import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Landmark, Plus, Pencil, Trash2, Search, AlertTriangle, Calendar, TrendingDown } from "lucide-react";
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
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { differenceInDays, format, parseISO } from "date-fns";
import { AdvisorSection } from "@/components/advisor-section";

export const Route = createFileRoute("/_authenticated/loans")({
  head: () => ({ meta: [{ title: "Loans — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: LoansPage,
});

const LOAN_TYPES = [
  { value: "home", label: "Home Loan", color: "#10b981" },
  { value: "personal", label: "Personal Loan", color: "#3b82f6" },
  { value: "vehicle", label: "Vehicle Loan", color: "#f59e0b" },
  { value: "education", label: "Education Loan", color: "#8b5cf6" },
  { value: "business", label: "Business Loan", color: "#ec4899" },
] as const;

type LoanType = (typeof LOAN_TYPES)[number]["value"];

const schema = z.object({
  type: z.enum(["home", "personal", "vehicle", "education", "business"]),
  lender: z.string().min(1, "Lender is required").max(200),
  principal: z.coerce.number().min(0),
  outstanding: z.coerce.number().min(0),
  emi: z.coerce.number().min(0),
  interest_rate: z.coerce.number().min(0).optional(),
  tenure_months: z.coerce.number().min(1).optional(),
  start_date: z.string().optional(),
  next_due_date: z.string().optional(),
  notes: z.string().optional(),
  advisor_id: z.string().optional(),
  advisor_notes: z.string().optional(),
  advisor_commission: z.coerce.number().optional(),
});

type FormValues = z.infer<typeof schema>;

async function fetchLoans() {
  const { data, error } = await supabase.from("loans").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

type Loan = Awaited<ReturnType<typeof fetchLoans>>[number];

function LoansPage() {
  const qc = useQueryClient();
  const { data: loans = [], isLoading } = useQuery({ queryKey: ["loans"], queryFn: fetchLoans });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Loan | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");

  const form = useForm<FormValues>({ resolver: zodResolver(schema) });

  const upsert = useMutation({
    mutationFn: async (values: FormValues) => {
      const { data: u } = await supabase.auth.getUser();
      const payload = {
        ...values, owner_id: u.user!.id,
        interest_rate: values.interest_rate ?? null,
        tenure_months: values.tenure_months ?? null,
        start_date: values.start_date || null,
        next_due_date: values.next_due_date || null,
        notes: values.notes || null,
        advisor_id: values.advisor_id || null,
        advisor_notes: values.advisor_notes || null,
        advisor_commission: values.advisor_commission ?? null,
      };
      if (editing) {
        const { error } = await supabase.from("loans").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("loans").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["loans"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(editing ? "Loan updated" : "Loan added");
      setOpen(false); setEditing(null); form.reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("loans").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["loans"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Loan deleted");
      setDeleteId(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAdd = () => { setEditing(null); form.reset({ type: "home", principal: 0, outstanding: 0, emi: 0 }); setOpen(true); };
  const openEdit = (l: Loan) => {
    setEditing(l);
    form.reset({
      type: l.type as LoanType, lender: l.lender,
      principal: l.principal, outstanding: l.outstanding, emi: l.emi,
      interest_rate: l.interest_rate ?? undefined,
      tenure_months: l.tenure_months ?? undefined,
      start_date: l.start_date ?? "", next_due_date: l.next_due_date ?? "",
      notes: l.notes ?? "",
      advisor_id: (l as any).advisor_id ?? undefined,
      advisor_notes: (l as any).advisor_notes ?? "",
      advisor_commission: (l as any).advisor_commission ?? undefined,
    });
    setOpen(true);
  };

  const filtered = useMemo(() => {
    let list = loans;
    if (filterType !== "all") list = list.filter((l) => l.type === filterType);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((l) => l.lender.toLowerCase().includes(q));
    }
    return list;
  }, [loans, search, filterType]);

  const totalOutstanding = loans.reduce((s, l) => s + l.outstanding, 0);
  const totalEMI = loans.reduce((s, l) => s + l.emi, 0);
  const totalPrincipal = loans.reduce((s, l) => s + l.principal, 0);
  const repaidPct = totalPrincipal > 0 ? ((totalPrincipal - totalOutstanding) / totalPrincipal) * 100 : 0;

  const dueSoon = loans.filter((l) => {
    if (!l.next_due_date) return false;
    const d = differenceInDays(parseISO(l.next_due_date), new Date());
    return d >= 0 && d <= 7;
  });

  const byType = LOAN_TYPES.map((t) => ({
    name: t.label,
    value: loans.filter((l) => l.type === t.value).reduce((s, l) => s + l.outstanding, 0),
    color: t.color,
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
            <Landmark className="h-7 w-7 text-emerald" /> Loans
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Track EMIs, outstanding balances and due dates.</p>
        </div>
        <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
          <Plus className="mr-1.5 h-4 w-4" /> Add Loan
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Loans", value: String(loans.length), icon: Landmark, tone: "primary" },
          { label: "Total Outstanding", value: inr(totalOutstanding), icon: TrendingDown, tone: "destructive" },
          { label: "Monthly EMI", value: inr(totalEMI), icon: Calendar, tone: "primary" },
          { label: "EMI Due Soon", value: String(dueSoon.length), icon: AlertTriangle, tone: dueSoon.length > 0 ? "destructive" : "emerald" },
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

      {loans.length > 0 && (
        <div className="glass-card p-5">
          <h2 className="mb-2 font-display text-base font-semibold">Overall Repayment Progress</h2>
          <div className="flex items-center gap-3">
            <Progress value={repaidPct} className="flex-1" />
            <span className="w-14 text-right text-sm text-muted-foreground">{repaidPct.toFixed(1)}%</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{inr(totalPrincipal - totalOutstanding)} repaid of {inr(totalPrincipal)}</p>
        </div>
      )}

      {dueSoon.length > 0 && (
        <div className="glass-card border-amber-500/30 p-4">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-500">
            <AlertTriangle className="h-4 w-4" /> EMI Due This Week
          </h3>
          <div className="space-y-1">
            {dueSoon.map((l) => (
              <div key={l.id} className="flex items-center justify-between text-sm">
                <span>{l.lender} ({LOAN_TYPES.find(t => t.value === l.type)?.label})</span>
                <span className="text-amber-500">{inr(l.emi)} — {l.next_due_date && format(parseISO(l.next_due_date), "d MMM")}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {loans.length > 0 && byType.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="glass-card p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Outstanding by Type</h2>
            <div className="h-56">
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
          <div className="glass-card p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Loan Overview</h2>
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={loans.slice(0, 6).map(l => ({ name: l.lender.slice(0,10), outstanding: l.outstanding, emi: l.emi }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="name" fontSize={11} stroke="var(--color-muted-foreground)" />
                  <YAxis tickFormatter={(v) => compactINR(v)} fontSize={11} stroke="var(--color-muted-foreground)" />
                  <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                  <Bar dataKey="outstanding" name="Outstanding" fill="var(--color-destructive)" opacity={0.7} radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by lender…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All Types" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {LOAN_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="glass-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20 text-muted-foreground">
            <Landmark className="h-12 w-12 opacity-20" />
            <p className="text-sm">{loans.length === 0 ? "No loans yet." : "No results."}</p>
            {loans.length === 0 && <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90"><Plus className="mr-1.5 h-4 w-4" /> Add Loan</Button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/30">
                  <th className="px-4 py-3 text-left font-medium">Lender</th>
                  <th className="px-4 py-3 text-left font-medium">Type</th>
                  <th className="px-4 py-3 text-right font-medium">Principal</th>
                  <th className="px-4 py-3 text-right font-medium">Outstanding</th>
                  <th className="px-4 py-3 text-right font-medium">EMI/mo</th>
                  <th className="px-4 py-3 text-left font-medium">Next Due</th>
                  <th className="px-4 py-3 text-left font-medium">Repaid</th>
                  <th className="px-4 py-3 text-center font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((l, i) => {
                  const repaid = l.principal > 0 ? ((l.principal - l.outstanding) / l.principal) * 100 : 0;
                  const typeInfo = LOAN_TYPES.find((t) => t.value === l.type);
                  const dueStatus = l.next_due_date ? (() => {
                    const d = differenceInDays(parseISO(l.next_due_date), new Date());
                    if (d < 0) return { cls: "text-destructive", label: "Overdue" };
                    if (d <= 7) return { cls: "text-amber-500", label: `${d}d` };
                    return { cls: "text-muted-foreground", label: format(parseISO(l.next_due_date), "d MMM") };
                  })() : null;
                  return (
                    <motion.tr key={l.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                      className="border-b border-border/40 transition-colors hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{l.lender}</div>
                        {l.interest_rate && <div className="text-xs text-muted-foreground">{l.interest_rate}% p.a.</div>}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary" style={{ backgroundColor: `${typeInfo?.color}20`, color: typeInfo?.color }}>
                          {typeInfo?.label ?? l.type}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{inr(l.principal)}</td>
                      <td className="px-4 py-3 text-right font-mono font-medium text-destructive">{inr(l.outstanding)}</td>
                      <td className="px-4 py-3 text-right font-mono">{inr(l.emi)}</td>
                      <td className={`px-4 py-3 text-sm font-medium ${dueStatus?.cls ?? ""}`}>{dueStatus?.label ?? "—"}</td>
                      <td className="px-4 py-3 min-w-[100px]">
                        <div className="flex items-center gap-2">
                          <Progress value={repaid} className="h-1.5 flex-1" />
                          <span className="w-9 text-right text-xs text-muted-foreground">{repaid.toFixed(0)}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(l)} className="h-7 w-7"><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteId(l.id)} className="h-7 w-7 text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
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
          <DialogHeader><DialogTitle>{editing ? "Edit Loan" : "Add Loan"}</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit((v) => upsert.mutate(v))} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Loan Type *</Label>
                <Select value={form.watch("type")} onValueChange={(v) => form.setValue("type", v as LoanType)}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>{LOAN_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Lender / Bank *</Label>
                <Input {...form.register("lender")} placeholder="e.g. HDFC Bank" className="mt-1.5" />
                {form.formState.errors.lender && <p className="mt-1 text-xs text-destructive">{form.formState.errors.lender.message}</p>}
              </div>
              <div>
                <Label>Principal Amount (₹) *</Label>
                <Input {...form.register("principal")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Outstanding Balance (₹) *</Label>
                <Input {...form.register("outstanding")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Monthly EMI (₹) *</Label>
                <Input {...form.register("emi")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Interest Rate (% p.a.)</Label>
                <Input {...form.register("interest_rate")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Tenure (months)</Label>
                <Input {...form.register("tenure_months")} type="number" min={1} className="mt-1.5" />
              </div>
              <div>
                <Label>Start Date</Label>
                <Input {...form.register("start_date")} type="date" className="mt-1.5" />
              </div>
              <div>
                <Label>Next Due Date</Label>
                <Input {...form.register("next_due_date")} type="date" className="mt-1.5" />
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
                {upsert.isPending ? "Saving…" : editing ? "Update" : "Add Loan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Loan?</AlertDialogTitle><AlertDialogDescription>This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && remove.mutate(deleteId)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
