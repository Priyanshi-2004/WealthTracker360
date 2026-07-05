import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Car, Plus, Pencil, Trash2, Search, AlertTriangle, TrendingDown } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { inr, compactINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { differenceInDays, format, parseISO } from "date-fns";

export const Route = createFileRoute("/_authenticated/vehicles")({
  head: () => ({ meta: [{ title: "Vehicles — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: VehiclesPage,
});

const schema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  registration_number: z.string().optional(),
  purchase_date: z.string().optional(),
  purchase_value: z.coerce.number().min(0).optional(),
  current_value: z.coerce.number().min(0).optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

async function fetchVehicles() {
  const { data, error } = await supabase.from("vehicles").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

type Vehicle = Awaited<ReturnType<typeof fetchVehicles>>[number];

// Simple straight-line depreciation estimate: 15% per year for most vehicles
function estimateDepreciation(purchaseValue: number, purchaseDate: string | null): number {
  if (!purchaseDate || !purchaseValue) return 0;
  const years = (new Date().getTime() - new Date(purchaseDate).getTime()) / (1000 * 60 * 60 * 24 * 365.25);
  return Math.round(purchaseValue * Math.min(0.15 * years, 0.85));
}

function VehiclesPage() {
  const qc = useQueryClient();
  const { data: vehicles = [], isLoading } = useQuery({ queryKey: ["vehicles"], queryFn: fetchVehicles });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const form = useForm<FormValues>({ resolver: zodResolver(schema) });

  const upsert = useMutation({
    mutationFn: async (values: FormValues) => {
      const { data: u } = await supabase.auth.getUser();
      const payload = {
        ...values, owner_id: u.user!.id,
        registration_number: values.registration_number || null,
        purchase_date: values.purchase_date || null,
        purchase_value: values.purchase_value ?? null,
        current_value: values.current_value ?? null,
        notes: values.notes || null,
      };
      if (editing) {
        const { error } = await supabase.from("vehicles").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("vehicles").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vehicles"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(editing ? "Vehicle updated" : "Vehicle added");
      setOpen(false); setEditing(null); form.reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("vehicles").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vehicles"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Vehicle deleted");
      setDeleteId(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAdd = () => { setEditing(null); form.reset({ purchase_value: 0, current_value: 0 }); setOpen(true); };
  const openEdit = (v: Vehicle) => {
    setEditing(v);
    form.reset({
      name: v.name, registration_number: v.registration_number ?? "",
      purchase_date: v.purchase_date ?? "", purchase_value: v.purchase_value ?? undefined,
      current_value: v.current_value ?? undefined, notes: v.notes ?? "",
    });
    setOpen(true);
  };

  const filtered = useMemo(() => {
    if (!search) return vehicles;
    const q = search.toLowerCase();
    return vehicles.filter((v) => v.name.toLowerCase().includes(q) || (v.registration_number ?? "").toLowerCase().includes(q));
  }, [vehicles, search]);

  const totalValue = vehicles.reduce((s, v) => s + (v.current_value ?? 0), 0);
  const totalPurchase = vehicles.reduce((s, v) => s + (v.purchase_value ?? 0), 0);
  const totalDepreciation = totalPurchase - totalValue;

  const chartData = vehicles.slice(0, 8).map((v) => ({
    name: v.name.slice(0, 10),
    purchase: v.purchase_value ?? 0,
    current: v.current_value ?? 0,
  }));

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
            <Car className="h-7 w-7 text-emerald" /> Vehicles
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Track your vehicles, depreciation and insurance.</p>
        </div>
        <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
          <Plus className="mr-1.5 h-4 w-4" /> Add Vehicle
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total Vehicles", value: String(vehicles.length), icon: Car, tone: "primary" },
          { label: "Current Value", value: inr(totalValue), icon: Car, tone: "emerald" },
          { label: "Depreciation", value: inr(totalDepreciation), icon: TrendingDown, tone: "destructive" },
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

      {vehicles.length > 1 && (
        <div className="glass-card p-5">
          <h2 className="mb-4 font-display text-base font-semibold">Purchase vs Current Value</h2>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="name" fontSize={11} stroke="var(--color-muted-foreground)" />
                <YAxis tickFormatter={(v) => compactINR(v)} fontSize={11} stroke="var(--color-muted-foreground)" />
                <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                <Bar dataKey="purchase" name="Purchase" fill="var(--color-muted-foreground)" opacity={0.4} radius={[4,4,0,0]} />
                <Bar dataKey="current" name="Current" fill="var(--color-emerald)" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search vehicles…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="glass-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20 text-muted-foreground">
            <Car className="h-12 w-12 opacity-20" />
            <p className="text-sm">{vehicles.length === 0 ? "No vehicles yet." : "No results."}</p>
            {vehicles.length === 0 && <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90"><Plus className="mr-1.5 h-4 w-4" /> Add Vehicle</Button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/30">
                  <th className="px-4 py-3 text-left font-medium">Vehicle</th>
                  <th className="px-4 py-3 text-left font-medium">Registration</th>
                  <th className="px-4 py-3 text-right font-medium">Purchase Value</th>
                  <th className="px-4 py-3 text-right font-medium">Current Value</th>
                  <th className="px-4 py-3 text-right font-medium">Depreciation</th>
                  <th className="px-4 py-3 text-center font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((v, i) => {
                  const dep = (v.purchase_value ?? 0) - (v.current_value ?? 0);
                  const depPct = v.purchase_value ? (dep / v.purchase_value) * 100 : 0;
                  return (
                    <motion.tr key={v.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                      className="border-b border-border/40 transition-colors hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{v.name}</div>
                        {v.purchase_date && <div className="text-xs text-muted-foreground">Bought {format(parseISO(v.purchase_date), "MMM yyyy")}</div>}
                      </td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">{v.registration_number ?? "—"}</td>
                      <td className="px-4 py-3 text-right font-mono">{v.purchase_value ? inr(v.purchase_value) : "—"}</td>
                      <td className="px-4 py-3 text-right font-mono font-medium">{v.current_value ? inr(v.current_value) : "—"}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-destructive">
                        {dep > 0 ? <>-{inr(dep)}<br />-{depPct.toFixed(1)}%</> : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(v)} className="h-7 w-7"><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteId(v.id)} className="h-7 w-7 text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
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
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Edit Vehicle" : "Add Vehicle"}</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit((v) => upsert.mutate(v))} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Vehicle Name *</Label>
                <Input {...form.register("name")} placeholder="e.g. Honda City 2020" className="mt-1.5" />
                {form.formState.errors.name && <p className="mt-1 text-xs text-destructive">{form.formState.errors.name.message}</p>}
              </div>
              <div>
                <Label>Registration Number</Label>
                <Input {...form.register("registration_number")} placeholder="e.g. DL01AB1234" className="mt-1.5" />
              </div>
              <div>
                <Label>Purchase Date</Label>
                <Input {...form.register("purchase_date")} type="date" className="mt-1.5" />
              </div>
              <div>
                <Label>Purchase Value (₹)</Label>
                <Input {...form.register("purchase_value")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Current Value (₹)</Label>
                <Input {...form.register("current_value")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div className="sm:col-span-2">
                <Label>Notes</Label>
                <Textarea {...form.register("notes")} className="mt-1.5" rows={2} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setOpen(false); setEditing(null); form.reset(); }}>Cancel</Button>
              <Button type="submit" disabled={upsert.isPending} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                {upsert.isPending ? "Saving…" : editing ? "Update" : "Add Vehicle"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Vehicle?</AlertDialogTitle><AlertDialogDescription>This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && remove.mutate(deleteId)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
