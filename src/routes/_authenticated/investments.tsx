import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  LineChart, TrendingUp, TrendingDown, Plus, Pencil, Trash2,
  Search, Filter, Download, Upload, ChevronUp, ChevronDown,
} from "lucide-react";
import {
  AreaChart, Area, PieChart, Pie, Cell, ResponsiveContainer,
  CartesianGrid, XAxis, YAxis, Tooltip, Legend, BarChart, Bar,
} from "recharts";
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

export const Route = createFileRoute("/_authenticated/investments")({
  head: () => ({ meta: [{ title: "Investments — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: InvestmentsPage,
});

const INVESTMENT_TYPES = [
  { value: "mutual_fund", label: "Mutual Fund" },
  { value: "stock", label: "Stock" },
  { value: "fixed_deposit", label: "Fixed Deposit" },
  { value: "ppf", label: "PPF" },
  { value: "nps", label: "NPS" },
  { value: "bond", label: "Bond" },
  { value: "gold", label: "Gold" },
  { value: "crypto", label: "Crypto" },
  { value: "epf", label: "EPF" },
] as const;

type InvestmentType = (typeof INVESTMENT_TYPES)[number]["value"];

const schema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  type: z.enum(["mutual_fund", "stock", "fixed_deposit", "ppf", "nps", "bond", "gold", "crypto", "epf"]),
  invested_amount: z.coerce.number().min(0),
  current_value: z.coerce.number().min(0),
  quantity: z.coerce.number().optional(),
  average_price: z.coerce.number().optional(),
  current_price: z.coerce.number().optional(),
  sip_amount: z.coerce.number().optional(),
  folio_number: z.string().optional(),
  provider: z.string().optional(),
  interest_rate: z.coerce.number().optional(),
  investment_date: z.string().optional(),
  maturity_date: z.string().optional(),
  nominee: z.string().optional(),
  notes: z.string().optional(),
  advisor_id: z.string().optional(),
  advisor_notes: z.string().optional(),
  advisor_commission: z.coerce.number().optional(),
});

type FormValues = z.infer<typeof schema>;

const TYPE_COLORS: Record<string, string> = {
  mutual_fund: "#10b981",
  stock: "#3b82f6",
  fixed_deposit: "#f59e0b",
  ppf: "#8b5cf6",
  nps: "#06b6d4",
  bond: "#ec4899",
  gold: "#eab308",
  crypto: "#f97316",
  epf: "#14b8a6",
};

const PIE_COLORS = Object.values(TYPE_COLORS);

async function fetchInvestments() {
  const { data, error } = await supabase
    .from("investments")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

type Investment = Awaited<ReturnType<typeof fetchInvestments>>[number];

type SortField = "name" | "invested_amount" | "current_value" | "type";
type SortDir = "asc" | "desc";

function InvestmentsPage() {
  const qc = useQueryClient();
  const { data: investments = [], isLoading } = useQuery({
    queryKey: ["investments"],
    queryFn: fetchInvestments,
  });

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Investment | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("current_value");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const form = useForm<FormValues>({ resolver: zodResolver(schema) });

  const upsert = useMutation({
    mutationFn: async (values: FormValues) => {
      const { data: u } = await supabase.auth.getUser();
      const payload = {
        ...values,
        quantity: values.quantity ?? null,
        average_price: values.average_price ?? null,
        current_price: values.current_price ?? null,
        sip_amount: values.sip_amount ?? null,
        folio_number: values.folio_number || null,
        provider: values.provider || null,
        interest_rate: values.interest_rate ?? null,
        investment_date: values.investment_date || null,
        maturity_date: values.maturity_date || null,
        nominee: values.nominee || null,
        notes: values.notes || null,
        owner_id: u.user!.id,
      };
      if (editing) {
        const { error } = await supabase.from("investments").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("investments").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["investments"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(editing ? "Investment updated" : "Investment added");
      setOpen(false);
      setEditing(null);
      form.reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("investments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["investments"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Investment deleted");
      setDeleteId(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAdd = () => {
    setEditing(null);
    form.reset({ type: "mutual_fund", invested_amount: 0, current_value: 0 });
    setOpen(true);
  };

  const openEdit = (inv: Investment) => {
    setEditing(inv);
    form.reset({
      name: inv.name,
      type: inv.type as InvestmentType,
      invested_amount: inv.invested_amount,
      current_value: inv.current_value,
      quantity: inv.quantity ?? undefined,
      average_price: inv.average_price ?? undefined,
      current_price: inv.current_price ?? undefined,
      sip_amount: inv.sip_amount ?? undefined,
      folio_number: inv.folio_number ?? "",
      provider: inv.provider ?? "",
      interest_rate: inv.interest_rate ?? undefined,
      investment_date: inv.investment_date ?? "",
      maturity_date: inv.maturity_date ?? "",
      nominee: inv.nominee ?? "",
      notes: inv.notes ?? "",
      advisor_id: (inv as any).advisor_id ?? undefined,
      advisor_notes: (inv as any).advisor_notes ?? "",
      advisor_commission: (inv as any).advisor_commission ?? undefined,
    });
    setOpen(true);
  };

  const filtered = useMemo(() => {
    let list = investments;
    if (filterType !== "all") list = list.filter((i) => i.type === filterType);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          (i.provider ?? "").toLowerCase().includes(q) ||
          (i.folio_number ?? "").toLowerCase().includes(q),
      );
    }
    list = [...list].sort((a, b) => {
      const av = a[sortField as keyof Investment] ?? 0;
      const bv = b[sortField as keyof Investment] ?? 0;
      if (typeof av === "string" && typeof bv === "string") {
        return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      return sortDir === "asc" ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
    return list;
  }, [investments, search, filterType, sortField, sortDir]);

  const totalInvested = investments.reduce((s, i) => s + i.invested_amount, 0);
  const totalValue = investments.reduce((s, i) => s + i.current_value, 0);
  const totalGain = totalValue - totalInvested;
  const gainPct = totalInvested > 0 ? (totalGain / totalInvested) * 100 : 0;

  // Allocation by type
  const byType = INVESTMENT_TYPES.map((t) => ({
    name: t.label,
    value: investments.filter((i) => i.type === t.value).reduce((s, i) => s + i.current_value, 0),
    type: t.value,
  })).filter((t) => t.value > 0);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortField(field); setSortDir("desc"); }
  };

  const SortIcon = ({ field }: { field: SortField }) =>
    sortField === field
      ? sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
      : null;

  const exportCSV = () => {
    const rows = [
      ["Name", "Type", "Provider", "Folio", "Invested", "Current Value", "Gain/Loss", "SIP Amount", "Maturity Date"],
      ...investments.map((i) => [
        i.name, i.type, i.provider ?? "", i.folio_number ?? "",
        i.invested_amount, i.current_value,
        i.current_value - i.invested_amount,
        i.sip_amount ?? "", i.maturity_date ?? "",
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "investments.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((n) => <Skeleton key={n} className="h-28" />)}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold flex items-center gap-2">
            <LineChart className="h-7 w-7 text-emerald" /> Investments
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Track all your investment holdings in one place.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCSV}>
            <Download className="mr-1.5 h-4 w-4" /> Export CSV
          </Button>
          <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
            <Plus className="mr-1.5 h-4 w-4" /> Add Investment
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Invested", value: inr(totalInvested), icon: Upload, tone: "primary" },
          { label: "Current Value", value: inr(totalValue), icon: TrendingUp, tone: "emerald" },
          {
            label: "Total Gain/Loss",
            value: `${totalGain >= 0 ? "+" : ""}${inr(totalGain)}`,
            icon: totalGain >= 0 ? TrendingUp : TrendingDown,
            tone: totalGain >= 0 ? "emerald" : "destructive",
          },
          { label: "Return %", value: `${gainPct >= 0 ? "+" : ""}${gainPct.toFixed(2)}%`, icon: LineChart, tone: gainPct >= 0 ? "emerald" : "destructive" },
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

      {/* Charts */}
      {investments.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="glass-card p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Allocation by Type</h2>
            <div className="h-64">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={byType} dataKey="value" innerRadius={55} outerRadius={90} paddingAngle={2}>
                    {byType.map((entry, i) => (
                      <Cell key={i} fill={TYPE_COLORS[entry.type] ?? PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Legend />
                  <Tooltip formatter={(v: number) => inr(v)}
                    contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="glass-card p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Invested vs Current Value</h2>
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={byType}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="name" fontSize={11} stroke="var(--color-muted-foreground)" />
                  <YAxis tickFormatter={(v) => compactINR(v)} fontSize={11} stroke="var(--color-muted-foreground)" />
                  <Tooltip formatter={(v: number) => inr(v)}
                    contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                  <Bar dataKey="value" name="Current Value" fill="var(--color-emerald)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search investments…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-48">
            <Filter className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Filter by type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {INVESTMENT_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20 text-muted-foreground">
            <LineChart className="h-12 w-12 opacity-20" />
            <p className="text-sm">{investments.length === 0 ? "No investments yet. Add your first one!" : "No results match your search."}</p>
            {investments.length === 0 && (
              <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                <Plus className="mr-1.5 h-4 w-4" /> Add Investment
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/30">
                  <th className="cursor-pointer px-4 py-3 text-left font-medium" onClick={() => toggleSort("name")}>
                    <span className="flex items-center gap-1">Name <SortIcon field="name" /></span>
                  </th>
                  <th className="cursor-pointer px-4 py-3 text-left font-medium" onClick={() => toggleSort("type")}>
                    <span className="flex items-center gap-1">Type <SortIcon field="type" /></span>
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Provider</th>
                  <th className="cursor-pointer px-4 py-3 text-right font-medium" onClick={() => toggleSort("invested_amount")}>
                    <span className="flex items-center justify-end gap-1">Invested <SortIcon field="invested_amount" /></span>
                  </th>
                  <th className="cursor-pointer px-4 py-3 text-right font-medium" onClick={() => toggleSort("current_value")}>
                    <span className="flex items-center justify-end gap-1">Current <SortIcon field="current_value" /></span>
                  </th>
                  <th className="px-4 py-3 text-right font-medium">Gain/Loss</th>
                  <th className="px-4 py-3 text-center font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv, i) => {
                  const gain = inv.current_value - inv.invested_amount;
                  const gainP = inv.invested_amount > 0 ? (gain / inv.invested_amount) * 100 : 0;
                  return (
                    <motion.tr key={inv.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.02 }}
                      className="border-b border-border/40 transition-colors hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="font-medium">{inv.name}</div>
                        {inv.folio_number && <div className="text-xs text-muted-foreground">Folio: {inv.folio_number}</div>}
                        {inv.sip_amount && <div className="text-xs text-emerald">SIP: {inr(inv.sip_amount)}/mo</div>}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary" style={{ backgroundColor: `${TYPE_COLORS[inv.type]}20`, color: TYPE_COLORS[inv.type] }}>
                          {INVESTMENT_TYPES.find((t) => t.value === inv.type)?.label ?? inv.type}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{inv.provider ?? "—"}</td>
                      <td className="px-4 py-3 text-right font-mono">{inr(inv.invested_amount)}</td>
                      <td className="px-4 py-3 text-right font-mono font-medium">{inr(inv.current_value)}</td>
                      <td className={`px-4 py-3 text-right font-mono text-xs ${gain >= 0 ? "text-emerald" : "text-destructive"}`}>
                        {gain >= 0 ? "+" : ""}{inr(gain)}
                        <div>{gainP >= 0 ? "+" : ""}{gainP.toFixed(1)}%</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(inv)} className="h-7 w-7">
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteId(inv.id)}
                            className="h-7 w-7 text-destructive hover:text-destructive">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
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

      {/* Add/Edit Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditing(null); form.reset(); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Investment" : "Add Investment"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit((v) => upsert.mutate(v))} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Name *</Label>
                <Input {...form.register("name")} placeholder="e.g. Axis Bluechip Fund" className="mt-1.5" />
                {form.formState.errors.name && <p className="mt-1 text-xs text-destructive">{form.formState.errors.name.message}</p>}
              </div>
              <div>
                <Label>Type *</Label>
                <Select value={form.watch("type")} onValueChange={(v) => form.setValue("type", v as InvestmentType)}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {INVESTMENT_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Provider / Broker</Label>
                <Input {...form.register("provider")} placeholder="e.g. Zerodha, SBI" className="mt-1.5" />
              </div>
              <div>
                <Label>Invested Amount (₹) *</Label>
                <Input {...form.register("invested_amount")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Current Value (₹) *</Label>
                <Input {...form.register("current_value")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Quantity / Units</Label>
                <Input {...form.register("quantity")} type="number" min={0} step="0.0001" className="mt-1.5" />
              </div>
              <div>
                <Label>Average / Purchase Price (₹)</Label>
                <Input {...form.register("average_price")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Current Price (₹)</Label>
                <Input {...form.register("current_price")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>SIP Amount (₹/month)</Label>
                <Input {...form.register("sip_amount")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Folio Number</Label>
                <Input {...form.register("folio_number")} className="mt-1.5" />
              </div>
              <div>
                <Label>Interest Rate (%)</Label>
                <Input {...form.register("interest_rate")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Investment Date</Label>
                <Input {...form.register("investment_date")} type="date" className="mt-1.5" />
              </div>
              <div>
                <Label>Maturity Date</Label>
                <Input {...form.register("maturity_date")} type="date" className="mt-1.5" />
              </div>
              <div>
                <Label>Nominee</Label>
                <Input {...form.register("nominee")} className="mt-1.5" />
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
              <Button type="button" variant="outline" onClick={() => { setOpen(false); setEditing(null); form.reset(); }}>
                Cancel
              </Button>
              <Button type="submit" disabled={upsert.isPending} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                {upsert.isPending ? "Saving…" : editing ? "Update" : "Add Investment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Investment?</AlertDialogTitle>
            <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && remove.mutate(deleteId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
