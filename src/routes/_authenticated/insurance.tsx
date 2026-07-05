import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Shield, Plus, Pencil, Trash2, Search, AlertTriangle, Calendar } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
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
import { differenceInDays, format, parseISO } from "date-fns";
import { AdvisorSection } from "@/components/advisor-section";

export const Route = createFileRoute("/_authenticated/insurance")({
  head: () => ({ meta: [{ title: "Insurance — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: InsurancePage,
});

const TYPES = [
  { value: "life", label: "Life", color: "#10b981" },
  { value: "health", label: "Health", color: "#3b82f6" },
  { value: "vehicle", label: "Vehicle", color: "#f59e0b" },
  { value: "property", label: "Property", color: "#8b5cf6" },
  { value: "term", label: "Term", color: "#ec4899" },
] as const;

type InsuranceType = (typeof TYPES)[number]["value"];

const FREQUENCIES = ["monthly", "quarterly", "half_yearly", "yearly"] as const;

const schema = z.object({
  policy_name: z.string().min(1, "Policy name is required").max(200),
  type: z.enum(["life", "health", "vehicle", "property", "term"]),
  provider: z.string().optional(),
  policy_number: z.string().optional(),
  premium: z.coerce.number().min(0),
  premium_frequency: z.string().optional(),
  sum_assured: z.coerce.number().min(0),
  nominee: z.string().optional(),
  start_date: z.string().optional(),
  renewal_date: z.string().optional(),
  maturity_date: z.string().optional(),
  notes: z.string().optional(),
  advisor_id: z.string().optional(),
  advisor_notes: z.string().optional(),
  advisor_commission: z.coerce.number().optional(),
});

type FormValues = z.infer<typeof schema>;

async function fetchPolicies() {
  const { data, error } = await supabase
    .from("insurance_policies")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

type Policy = Awaited<ReturnType<typeof fetchPolicies>>[number];

function InsurancePage() {
  const qc = useQueryClient();
  const { data: policies = [], isLoading } = useQuery({ queryKey: ["insurance"], queryFn: fetchPolicies });

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Policy | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");

  const form = useForm<FormValues>({ resolver: zodResolver(schema) });

  const upsert = useMutation({
    mutationFn: async (values: FormValues) => {
      const { data: u } = await supabase.auth.getUser();
      const payload = { ...values, owner_id: u.user!.id,
        provider: values.provider || null, policy_number: values.policy_number || null,
        premium_frequency: values.premium_frequency || null, nominee: values.nominee || null,
        start_date: values.start_date || null, renewal_date: values.renewal_date || null,
        maturity_date: values.maturity_date || null, notes: values.notes || null,
        advisor_id: values.advisor_id || null,
        advisor_notes: values.advisor_notes || null,
        advisor_commission: values.advisor_commission ?? null,
      };
      if (editing) {
        const { error } = await supabase.from("insurance_policies").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("insurance_policies").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["insurance"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(editing ? "Policy updated" : "Policy added");
      setOpen(false); setEditing(null); form.reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("insurance_policies").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["insurance"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); toast.success("Policy deleted"); setDeleteId(null); },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAdd = () => { setEditing(null); form.reset({ type: "life", premium: 0, sum_assured: 0 }); setOpen(true); };
  const openEdit = (p: Policy) => {
    setEditing(p);
    form.reset({
      policy_name: p.policy_name, type: p.type as InsuranceType,
      provider: p.provider ?? "", policy_number: p.policy_number ?? "",
      premium: p.premium, premium_frequency: p.premium_frequency ?? "",
      sum_assured: p.sum_assured, nominee: p.nominee ?? "",
      start_date: p.start_date ?? "", renewal_date: p.renewal_date ?? "",
      maturity_date: p.maturity_date ?? "", notes: p.notes ?? "",
      advisor_id: (p as any).advisor_id ?? undefined,
      advisor_notes: (p as any).advisor_notes ?? "",
      advisor_commission: (p as any).advisor_commission ?? undefined,
    });
    setOpen(true);
  };

  const filtered = useMemo(() => {
    let list = policies;
    if (filterType !== "all") list = list.filter((p) => p.type === filterType);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((p) => p.policy_name.toLowerCase().includes(q) || (p.provider ?? "").toLowerCase().includes(q));
    }
    return list;
  }, [policies, search, filterType]);

  const totalPremium = policies.reduce((s, p) => s + p.premium, 0);
  const totalCover = policies.reduce((s, p) => s + p.sum_assured, 0);

  const renewingSoon = policies.filter((p) => {
    if (!p.renewal_date) return false;
    const d = differenceInDays(parseISO(p.renewal_date), new Date());
    return d >= 0 && d <= 30;
  });

  const byType = TYPES.map((t) => ({
    name: t.label,
    value: policies.filter((p) => p.type === t.value).reduce((s, p) => s + p.sum_assured, 0),
    color: t.color,
  })).filter((t) => t.value > 0);

  const renewalStatus = (date: string | null) => {
    if (!date) return null;
    const d = differenceInDays(parseISO(date), new Date());
    if (d < 0) return { label: "Expired", cls: "bg-destructive/15 text-destructive" };
    if (d <= 30) return { label: `Due in ${d}d`, cls: "bg-amber-500/15 text-amber-500" };
    return { label: `Renews ${format(parseISO(date), "d MMM yyyy")}`, cls: "bg-emerald/15 text-emerald" };
  };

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
            <Shield className="h-7 w-7 text-emerald" /> Insurance
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage all your insurance policies.</p>
        </div>
        <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
          <Plus className="mr-1.5 h-4 w-4" /> Add Policy
        </Button>
      </div>

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Policies", value: String(policies.length), icon: Shield, tone: "primary" },
          { label: "Total Coverage", value: inr(totalCover), icon: Shield, tone: "emerald" },
          { label: "Annual Premium", value: inr(totalPremium), icon: Calendar, tone: "primary" },
          { label: "Renewing Soon", value: String(renewingSoon.length), icon: AlertTriangle, tone: renewingSoon.length > 0 ? "destructive" : "emerald" },
        ].map((c, i) => (
          <motion.div key={c.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }} className="glass-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">{c.label}</span>
              <span className={`grid h-8 w-8 place-items-center rounded-lg ${
                c.tone === "emerald" ? "bg-emerald/15 text-emerald" :
                c.tone === "destructive" ? "bg-destructive/15 text-destructive" : "bg-primary/10 text-primary"
              }`}><c.icon className="h-4 w-4" /></span>
            </div>
            <div className="mt-3 font-display text-xl font-semibold">{c.value}</div>
          </motion.div>
        ))}
      </div>

      {/* Renewal alerts */}
      {renewingSoon.length > 0 && (
        <div className="glass-card border-amber-500/30 p-4">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-500">
            <AlertTriangle className="h-4 w-4" /> Renewal Reminders
          </h3>
          <div className="space-y-1">
            {renewingSoon.map((p) => (
              <div key={p.id} className="flex items-center justify-between text-sm">
                <span>{p.policy_name} ({p.provider})</span>
                <span className="text-amber-500">{p.renewal_date && format(parseISO(p.renewal_date), "d MMM yyyy")}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts */}
      {policies.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="glass-card p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Coverage by Type</h2>
            <div className="h-60">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={byType} dataKey="value" innerRadius={50} outerRadius={85} paddingAngle={2}>
                    {byType.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Legend />
                  <Tooltip formatter={(v: number) => inr(v)}
                    contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="glass-card p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Sum Assured by Type</h2>
            <div className="h-60">
              <ResponsiveContainer>
                <BarChart data={byType}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="name" fontSize={11} stroke="var(--color-muted-foreground)" />
                  <YAxis tickFormatter={(v) => compactINR(v)} fontSize={11} stroke="var(--color-muted-foreground)" />
                  <Tooltip formatter={(v: number) => inr(v)}
                    contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                  <Bar dataKey="value" name="Sum Assured" radius={[6, 6, 0, 0]}>
                    {byType.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Filters + Table */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search policies…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All Types" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="glass-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20 text-muted-foreground">
            <Shield className="h-12 w-12 opacity-20" />
            <p className="text-sm">{policies.length === 0 ? "No policies yet." : "No results."}</p>
            {policies.length === 0 && <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90"><Plus className="mr-1.5 h-4 w-4" /> Add Policy</Button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/30">
                  <th className="px-4 py-3 text-left font-medium">Policy</th>
                  <th className="px-4 py-3 text-left font-medium">Type</th>
                  <th className="px-4 py-3 text-right font-medium">Premium</th>
                  <th className="px-4 py-3 text-right font-medium">Sum Assured</th>
                  <th className="px-4 py-3 text-left font-medium">Renewal</th>
                  <th className="px-4 py-3 text-center font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p, i) => {
                  const rs = renewalStatus(p.renewal_date);
                  const typeInfo = TYPES.find((t) => t.value === p.type);
                  return (
                    <motion.tr key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                      className="border-b border-border/40 transition-colors hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{p.policy_name}</div>
                        <div className="text-xs text-muted-foreground">{p.provider} {p.policy_number ? `• ${p.policy_number}` : ""}</div>
                        {p.nominee && <div className="text-xs text-muted-foreground">Nominee: {p.nominee}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary" style={{ backgroundColor: `${typeInfo?.color}20`, color: typeInfo?.color }}>
                          {typeInfo?.label ?? p.type}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {inr(p.premium)}
                        {p.premium_frequency && <div className="text-xs text-muted-foreground">{p.premium_frequency}</div>}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium">{inr(p.sum_assured)}</td>
                      <td className="px-4 py-3">
                        {rs && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${rs.cls}`}>{rs.label}</span>}
                      </td>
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

      {/* Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditing(null); form.reset(); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>{editing ? "Edit Policy" : "Add Policy"}</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit((v) => upsert.mutate(v))} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Policy Name *</Label>
                <Input {...form.register("policy_name")} placeholder="e.g. LIC Jeevan Anand" className="mt-1.5" />
                {form.formState.errors.policy_name && <p className="mt-1 text-xs text-destructive">{form.formState.errors.policy_name.message}</p>}
              </div>
              <div>
                <Label>Type *</Label>
                <Select value={form.watch("type")} onValueChange={(v) => form.setValue("type", v as InsuranceType)}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>{TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Provider / Company</Label>
                <Input {...form.register("provider")} placeholder="e.g. LIC, HDFC" className="mt-1.5" />
              </div>
              <div>
                <Label>Policy Number</Label>
                <Input {...form.register("policy_number")} className="mt-1.5" />
              </div>
              <div>
                <Label>Premium (₹) *</Label>
                <Input {...form.register("premium")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Premium Frequency</Label>
                <Select value={form.watch("premium_frequency") ?? ""} onValueChange={(v) => form.setValue("premium_frequency", v)}>
                  <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select…" /></SelectTrigger>
                  <SelectContent>{FREQUENCIES.map((f) => <SelectItem key={f} value={f}>{f.replace("_", " ")}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Sum Assured (₹) *</Label>
                <Input {...form.register("sum_assured")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Nominee</Label>
                <Input {...form.register("nominee")} className="mt-1.5" />
              </div>
              <div>
                <Label>Start Date</Label>
                <Input {...form.register("start_date")} type="date" className="mt-1.5" />
              </div>
              <div>
                <Label>Renewal Date</Label>
                <Input {...form.register("renewal_date")} type="date" className="mt-1.5" />
              </div>
              <div>
                <Label>Maturity Date</Label>
                <Input {...form.register("maturity_date")} type="date" className="mt-1.5" />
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
                {upsert.isPending ? "Saving…" : editing ? "Update" : "Add Policy"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Policy?</AlertDialogTitle><AlertDialogDescription>This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && remove.mutate(deleteId)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
