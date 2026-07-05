import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Home, Plus, Pencil, Trash2, Search, TrendingUp, TrendingDown, Building2 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { inr, compactINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { AdvisorSection } from "@/components/advisor-section";

export const Route = createFileRoute("/_authenticated/properties")({
  head: () => ({ meta: [{ title: "Properties — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: PropertiesPage,
});

const PROPERTY_TYPES = [
  { value: "residential", label: "Residential" },
  { value: "commercial", label: "Commercial" },
  { value: "land", label: "Land / Plot" },
  { value: "agricultural", label: "Agricultural" },
  { value: "industrial", label: "Industrial" },
] as const;

const schema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  property_type: z.string().optional(),
  address: z.string().optional(),
  purchase_value: z.coerce.number().min(0),
  current_value: z.coerce.number().min(0),
  ownership_percentage: z.coerce.number().min(0).max(100).optional(),
  rental_income: z.coerce.number().min(0).optional(),
  notes: z.string().optional(),
  advisor_id: z.string().optional(),
  advisor_notes: z.string().optional(),
  advisor_commission: z.coerce.number().optional(),
});

type FormValues = z.infer<typeof schema>;

async function fetchProperties() {
  const { data, error } = await supabase.from("properties").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

type Property = Awaited<ReturnType<typeof fetchProperties>>[number];

const TYPE_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ec4899"];

function PropertiesPage() {
  const qc = useQueryClient();
  const { data: properties = [], isLoading } = useQuery({ queryKey: ["properties"], queryFn: fetchProperties });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Property | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const form = useForm<FormValues>({ resolver: zodResolver(schema) });

  const upsert = useMutation({
    mutationFn: async (values: FormValues) => {
      const { data: u } = await supabase.auth.getUser();
      const payload = {
        ...values, owner_id: u.user!.id,
        property_type: values.property_type || null,
        address: values.address || null,
        ownership_percentage: values.ownership_percentage ?? null,
        rental_income: values.rental_income ?? null,
        notes: values.notes || null,
        advisor_id: values.advisor_id || null,
        advisor_notes: values.advisor_notes || null,
        advisor_commission: values.advisor_commission ?? null,
      };
      if (editing) {
        const { error } = await supabase.from("properties").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("properties").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(editing ? "Property updated" : "Property added");
      setOpen(false); setEditing(null); form.reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("properties").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["properties"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Property deleted");
      setDeleteId(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAdd = () => { setEditing(null); form.reset({ purchase_value: 0, current_value: 0, ownership_percentage: 100 }); setOpen(true); };
  const openEdit = (p: Property) => {
    setEditing(p);
    form.reset({
      name: p.name, property_type: p.property_type ?? "", address: p.address ?? "",
      purchase_value: p.purchase_value, current_value: p.current_value,
      ownership_percentage: p.ownership_percentage ?? 100, rental_income: p.rental_income ?? undefined,
      notes: p.notes ?? "",
      advisor_id: (p as any).advisor_id ?? undefined,
      advisor_notes: (p as any).advisor_notes ?? "",
      advisor_commission: (p as any).advisor_commission ?? undefined,
    });
    setOpen(true);
  };

  const filtered = useMemo(() => {
    if (!search) return properties;
    const q = search.toLowerCase();
    return properties.filter((p) => p.name.toLowerCase().includes(q) || (p.address ?? "").toLowerCase().includes(q));
  }, [properties, search]);

  const totalPurchase = properties.reduce((s, p) => s + p.purchase_value, 0);
  const totalCurrent = properties.reduce((s, p) => s + p.current_value, 0);
  const totalRental = properties.reduce((s, p) => s + (p.rental_income ?? 0), 0);
  const appreciation = totalCurrent - totalPurchase;

  const byType = PROPERTY_TYPES.map((t, i) => ({
    name: t.label,
    value: properties.filter((p) => p.property_type === t.value).reduce((s, p) => s + p.current_value, 0),
    color: TYPE_COLORS[i],
  })).filter((t) => t.value > 0);

  if (isLoading) return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <Skeleton className="h-10 w-48" />
      {[1,2,3].map(n => <Skeleton key={n} className="h-28" />)}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold flex items-center gap-2">
            <Home className="h-7 w-7 text-emerald" /> Properties
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Track real estate holdings, appreciation and rental income.</p>
        </div>
        <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
          <Plus className="mr-1.5 h-4 w-4" /> Add Property
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Properties", value: String(properties.length), icon: Building2, tone: "primary" },
          { label: "Current Value", value: inr(totalCurrent), icon: Home, tone: "emerald" },
          { label: "Appreciation", value: `${appreciation >= 0 ? "+" : ""}${inr(appreciation)}`, icon: appreciation >= 0 ? TrendingUp : TrendingDown, tone: appreciation >= 0 ? "emerald" : "destructive" },
          { label: "Monthly Rental", value: inr(totalRental), icon: TrendingUp, tone: "primary" },
        ].map((c, i) => (
          <motion.div key={c.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">{c.label}</span>
              <span className={`grid h-8 w-8 place-items-center rounded-lg ${c.tone === "emerald" ? "bg-emerald/15 text-emerald" : c.tone === "destructive" ? "bg-destructive/15 text-destructive" : "bg-primary/10 text-primary"}`}>
                <c.icon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-xl font-semibold">{c.value}</div>
          </motion.div>
        ))}
      </div>

      {properties.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="glass-card p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Purchase vs Current Value</h2>
            <div className="h-60">
              <ResponsiveContainer>
                <BarChart data={properties.slice(0, 8).map((p) => ({ name: p.name.slice(0, 12), purchase: p.purchase_value, current: p.current_value }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="name" fontSize={10} stroke="var(--color-muted-foreground)" />
                  <YAxis tickFormatter={(v) => compactINR(v)} fontSize={10} stroke="var(--color-muted-foreground)" />
                  <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                  <Bar dataKey="purchase" name="Purchase Value" fill="var(--color-muted-foreground)" opacity={0.4} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="current" name="Current Value" fill="var(--color-emerald)" radius={[4, 4, 0, 0]} />
                  <Legend />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          {byType.length > 0 && (
            <div className="glass-card p-5">
              <h2 className="mb-4 font-display text-base font-semibold">Portfolio by Type</h2>
              <div className="h-60">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={byType} dataKey="value" innerRadius={50} outerRadius={80} paddingAngle={2}>
                      {byType.map((e, i) => <Cell key={i} fill={e.color} />)}
                    </Pie>
                    <Legend />
                    <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search properties…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="glass-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20 text-muted-foreground">
            <Home className="h-12 w-12 opacity-20" />
            <p className="text-sm">{properties.length === 0 ? "No properties yet." : "No results."}</p>
            {properties.length === 0 && <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90"><Plus className="mr-1.5 h-4 w-4" /> Add Property</Button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/30">
                  <th className="px-4 py-3 text-left font-medium">Property</th>
                  <th className="px-4 py-3 text-left font-medium">Type</th>
                  <th className="px-4 py-3 text-right font-medium">Purchase Value</th>
                  <th className="px-4 py-3 text-right font-medium">Current Value</th>
                  <th className="px-4 py-3 text-right font-medium">Appreciation</th>
                  <th className="px-4 py-3 text-right font-medium">Rental/mo</th>
                  <th className="px-4 py-3 text-center font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p, i) => {
                  const app = p.current_value - p.purchase_value;
                  const appPct = p.purchase_value > 0 ? (app / p.purchase_value) * 100 : 0;
                  const typeLabel = PROPERTY_TYPES.find((t) => t.value === p.property_type)?.label ?? p.property_type ?? "—";
                  return (
                    <motion.tr key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                      className="border-b border-border/40 transition-colors hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{p.name}</div>
                        {p.address && <div className="text-xs text-muted-foreground">{p.address}</div>}
                        {p.ownership_percentage != null && p.ownership_percentage !== 100 && (
                          <div className="text-xs text-muted-foreground">{p.ownership_percentage}% ownership</div>
                        )}
                      </td>
                      <td className="px-4 py-3"><Badge variant="secondary">{typeLabel}</Badge></td>
                      <td className="px-4 py-3 text-right font-mono">{inr(p.purchase_value)}</td>
                      <td className="px-4 py-3 text-right font-mono font-medium">{inr(p.current_value)}</td>
                      <td className={`px-4 py-3 text-right text-xs font-mono ${app >= 0 ? "text-emerald" : "text-destructive"}`}>
                        {app >= 0 ? "+" : ""}{inr(app)}<br />{appPct >= 0 ? "+" : ""}{appPct.toFixed(1)}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{p.rental_income ? inr(p.rental_income) : "—"}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(p)} className="h-7 w-7"><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteId(p.id)} className="h-7 w-7 text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditing(null); form.reset(); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader><DialogTitle>{editing ? "Edit Property" : "Add Property"}</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit((v) => upsert.mutate(v))} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Property Name *</Label>
                <Input {...form.register("name")} placeholder="e.g. 2BHK Flat, Sector 62" className="mt-1.5" />
                {form.formState.errors.name && <p className="mt-1 text-xs text-destructive">{form.formState.errors.name.message}</p>}
              </div>
              <div>
                <Label>Property Type</Label>
                <Select value={form.watch("property_type") ?? ""} onValueChange={(v) => form.setValue("property_type", v)}>
                  <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select type…" /></SelectTrigger>
                  <SelectContent>{PROPERTY_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Ownership %</Label>
                <Input {...form.register("ownership_percentage")} type="number" min={0} max={100} step="0.1" className="mt-1.5" />
              </div>
              <div>
                <Label>Purchase Value (₹) *</Label>
                <Input {...form.register("purchase_value")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Current Value (₹) *</Label>
                <Input {...form.register("current_value")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Rental Income / month (₹)</Label>
                <Input {...form.register("rental_income")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div className="sm:col-span-2">
                <Label>Address</Label>
                <Input {...form.register("address")} className="mt-1.5" />
              </div>
              <div className="sm:col-span-2">
                <Label>Notes</Label>
                <Textarea {...form.register("notes")} className="mt-1.5" rows={2} />
              </div>
            </div>
            <AdvisorSection
              advisorId={form.watch("advisor_id")}
              advisorNotes={form.watch("advisor_notes")}
              advisorCommission={form.watch("advisor_commission")}
              onAdvisorChange={(id) => form.setValue("advisor_id", id)}
              onAdvisorNotesChange={(n) => form.setValue("advisor_notes", n)}
              onAdvisorCommissionChange={(c) => form.setValue("advisor_commission", c)}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setOpen(false); setEditing(null); form.reset(); }}>Cancel</Button>
              <Button type="submit" disabled={upsert.isPending} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                {upsert.isPending ? "Saving…" : editing ? "Update" : "Add Property"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Property?</AlertDialogTitle><AlertDialogDescription>This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && remove.mutate(deleteId)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
