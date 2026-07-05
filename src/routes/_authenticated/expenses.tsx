import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Receipt, Plus, Pencil, Trash2, Search, Download, TrendingUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, AreaChart, Area } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { inr, compactINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { format, parseISO, startOfMonth, endOfMonth, subMonths } from "date-fns";

export const Route = createFileRoute("/_authenticated/expenses")({
  head: () => ({ meta: [{ title: "Expenses — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: ExpensesPage,
});

const CATEGORIES = [
  { value: "food", label: "Food & Dining", color: "#f97316" },
  { value: "shopping", label: "Shopping", color: "#ec4899" },
  { value: "healthcare", label: "Healthcare", color: "#3b82f6" },
  { value: "bills", label: "Bills & Utilities", color: "#f59e0b" },
  { value: "travel", label: "Travel", color: "#8b5cf6" },
  { value: "education", label: "Education", color: "#06b6d4" },
  { value: "investments", label: "Investments", color: "#10b981" },
  { value: "entertainment", label: "Entertainment", color: "#14b8a6" },
  { value: "miscellaneous", label: "Miscellaneous", color: "#6b7280" },
] as const;

const schema = z.object({
  category: z.string().min(1, "Category is required"),
  amount: z.coerce.number().min(0.01, "Amount must be positive"),
  spent_on: z.string().min(1, "Date is required"),
  note: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

async function fetchExpenses() {
  const { data, error } = await supabase
    .from("expenses")
    .select("*")
    .order("spent_on", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

type Expense = Awaited<ReturnType<typeof fetchExpenses>>[number];

function ExpensesPage() {
  const qc = useQueryClient();
  const { data: expenses = [], isLoading } = useQuery({ queryKey: ["expenses"], queryFn: fetchExpenses });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterMonth, setFilterMonth] = useState(() => format(new Date(), "yyyy-MM"));

  const form = useForm<FormValues>({ resolver: zodResolver(schema) });

  const upsert = useMutation({
    mutationFn: async (values: FormValues) => {
      const { data: u } = await supabase.auth.getUser();
      const payload = { ...values, owner_id: u.user!.id, note: values.note || null };
      if (editing) {
        const { error } = await supabase.from("expenses").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("expenses").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(editing ? "Expense updated" : "Expense added");
      setOpen(false); setEditing(null); form.reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("expenses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Expense deleted");
      setDeleteId(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAdd = () => {
    setEditing(null);
    form.reset({ spent_on: format(new Date(), "yyyy-MM-dd"), amount: undefined as any });
    setOpen(true);
  };
  const openEdit = (e: Expense) => {
    setEditing(e);
    form.reset({ category: e.category, amount: e.amount, spent_on: e.spent_on, note: e.note ?? "" });
    setOpen(true);
  };

  const filtered = useMemo(() => {
    let list = expenses;
    if (filterCategory !== "all") list = list.filter((e) => e.category === filterCategory);
    if (filterMonth) {
      list = list.filter((e) => e.spent_on.startsWith(filterMonth));
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((e) => (e.note ?? "").toLowerCase().includes(q) || e.category.toLowerCase().includes(q));
    }
    return list;
  }, [expenses, search, filterCategory, filterMonth]);

  const monthTotal = filtered.reduce((s, e) => s + e.amount, 0);

  // Monthly trend (last 6 months)
  const monthlyTrend = Array.from({ length: 6 }).map((_, i) => {
    const d = subMonths(new Date(), 5 - i);
    const key = format(d, "yyyy-MM");
    const total = expenses.filter((e) => e.spent_on.startsWith(key)).reduce((s, e) => s + e.amount, 0);
    return { month: format(d, "MMM"), amount: total };
  });

  // Category breakdown for the filtered month
  const byCategory = CATEGORIES.map((c) => ({
    name: c.label, value: filtered.filter((e) => e.category === c.value).reduce((s, e) => s + e.amount, 0), color: c.color,
  })).filter((c) => c.value > 0);

  const prevMonthKey = format(subMonths(new Date(), 1), "yyyy-MM");
  const prevMonthTotal = expenses.filter((e) => e.spent_on.startsWith(prevMonthKey)).reduce((s, e) => s + e.amount, 0);
  const currMonthTotal = expenses.filter((e) => e.spent_on.startsWith(format(new Date(), "yyyy-MM"))).reduce((s, e) => s + e.amount, 0);
  const momChange = prevMonthTotal > 0 ? ((currMonthTotal - prevMonthTotal) / prevMonthTotal) * 100 : 0;

  const exportCSV = () => {
    const rows = [["Date", "Category", "Amount", "Note"], ...filtered.map((e) => [e.spent_on, e.category, e.amount, e.note ?? ""])];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "expenses.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const monthOptions = Array.from({ length: 12 }).map((_, i) => {
    const d = subMonths(new Date(), i);
    return { value: format(d, "yyyy-MM"), label: format(d, "MMM yyyy") };
  });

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
            <Receipt className="h-7 w-7 text-emerald" /> Expenses
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Track spending across categories with monthly analytics.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCSV}><Download className="mr-1.5 h-4 w-4" /> Export</Button>
          <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
            <Plus className="mr-1.5 h-4 w-4" /> Add Expense
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "This Month", value: inr(currMonthTotal), icon: Receipt, tone: "primary" },
          { label: "Month-on-Month", value: `${momChange >= 0 ? "+" : ""}${momChange.toFixed(1)}%`, icon: TrendingUp, tone: momChange > 10 ? "destructive" : momChange < 0 ? "emerald" : "primary" },
          { label: "Filtered Total", value: inr(monthTotal), icon: Receipt, tone: "emerald" },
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

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="glass-card p-5">
          <h2 className="mb-4 font-display text-base font-semibold">Monthly Trend</h2>
          <div className="h-52">
            <ResponsiveContainer>
              <AreaChart data={monthlyTrend}>
                <defs>
                  <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-chart-2)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--color-chart-2)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="month" fontSize={11} stroke="var(--color-muted-foreground)" />
                <YAxis tickFormatter={(v) => compactINR(v)} fontSize={11} stroke="var(--color-muted-foreground)" />
                <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                <Area type="monotone" dataKey="amount" stroke="var(--color-chart-2)" strokeWidth={2} fill="url(#expGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="glass-card p-5">
          <h2 className="mb-4 font-display text-base font-semibold">Spending by Category</h2>
          <div className="h-52">
            {byCategory.length === 0 ? (
              <div className="grid h-full place-items-center text-sm text-muted-foreground">No data for selected period</div>
            ) : (
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={byCategory} dataKey="value" innerRadius={45} outerRadius={75} paddingAngle={2}>
                    {byCategory.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Legend formatter={(v) => <span className="text-xs">{v}</span>} />
                  <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search expenses…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All Categories" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterMonth} onValueChange={setFilterMonth}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            {monthOptions.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="glass-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20 text-muted-foreground">
            <Receipt className="h-12 w-12 opacity-20" />
            <p className="text-sm">{expenses.length === 0 ? "No expenses recorded yet." : "No results for selection."}</p>
            {expenses.length === 0 && <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90"><Plus className="mr-1.5 h-4 w-4" /> Add Expense</Button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/30">
                  <th className="px-4 py-3 text-left font-medium">Date</th>
                  <th className="px-4 py-3 text-left font-medium">Category</th>
                  <th className="px-4 py-3 text-left font-medium">Note</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  <th className="px-4 py-3 text-center font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e, i) => {
                  const cat = CATEGORIES.find((c) => c.value === e.category);
                  return (
                    <motion.tr key={e.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                      className="border-b border-border/40 transition-colors hover:bg-muted/20">
                      <td className="px-4 py-3 text-muted-foreground">{format(parseISO(e.spent_on), "d MMM yyyy")}</td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary" style={{ backgroundColor: `${cat?.color}20`, color: cat?.color }}>
                          {cat?.label ?? e.category}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{e.note ?? "—"}</td>
                      <td className="px-4 py-3 text-right font-mono font-medium">{inr(e.amount)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(e)} className="h-7 w-7"><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteId(e.id)} className="h-7 w-7 text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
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
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Expense" : "Add Expense"}</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit((v) => upsert.mutate(v))} className="space-y-4">
            <div>
              <Label>Category *</Label>
              <Select value={form.watch("category") ?? ""} onValueChange={(v) => form.setValue("category", v)}>
                <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select category…" /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
              {form.formState.errors.category && <p className="mt-1 text-xs text-destructive">{form.formState.errors.category.message}</p>}
            </div>
            <div>
              <Label>Amount (₹) *</Label>
              <Input {...form.register("amount")} type="number" min={0.01} step="0.01" className="mt-1.5" />
              {form.formState.errors.amount && <p className="mt-1 text-xs text-destructive">{form.formState.errors.amount.message}</p>}
            </div>
            <div>
              <Label>Date *</Label>
              <Input {...form.register("spent_on")} type="date" className="mt-1.5" />
            </div>
            <div>
              <Label>Note</Label>
              <Input {...form.register("note")} placeholder="Optional description…" className="mt-1.5" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setOpen(false); setEditing(null); form.reset(); }}>Cancel</Button>
              <Button type="submit" disabled={upsert.isPending} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                {upsert.isPending ? "Saving…" : editing ? "Update" : "Add Expense"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Expense?</AlertDialogTitle><AlertDialogDescription>This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && remove.mutate(deleteId)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
