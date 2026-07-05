import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { PiggyBank, Plus, Pencil, Trash2, Search, Wallet } from "lucide-react";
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

export const Route = createFileRoute("/_authenticated/accounts")({
  head: () => ({ meta: [{ title: "Bank Accounts — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: AccountsPage,
});

const ACCOUNT_TYPES = [
  { value: "savings", label: "Savings" },
  { value: "current", label: "Current" },
  { value: "salary", label: "Salary" },
  { value: "fd", label: "Fixed Deposit" },
  { value: "rd", label: "Recurring Deposit" },
  { value: "nre", label: "NRE" },
  { value: "nro", label: "NRO" },
] as const;

const schema = z.object({
  bank_name: z.string().min(1, "Bank name is required").max(200),
  account_type: z.string().optional(),
  account_number: z.string().optional(),
  ifsc_code: z.string().optional(),
  balance: z.coerce.number(),
  notes: z.string().optional(),
  advisor_id: z.string().optional(),
  advisor_notes: z.string().optional(),
  advisor_commission: z.coerce.number().optional(),
});

type FormValues = z.infer<typeof schema>;

async function fetchAccounts() {
  const { data, error } = await supabase.from("bank_accounts").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

type Account = Awaited<ReturnType<typeof fetchAccounts>>[number];

const COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#f97316"];

function AccountsPage() {
  const qc = useQueryClient();
  const { data: accounts = [], isLoading } = useQuery({ queryKey: ["accounts"], queryFn: fetchAccounts });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const form = useForm<FormValues>({ resolver: zodResolver(schema) });

  const upsert = useMutation({
    mutationFn: async (values: FormValues) => {
      const { data: u } = await supabase.auth.getUser();
      const payload = {
        ...values, owner_id: u.user!.id,
        account_type: values.account_type || null,
        account_number: values.account_number || null,
        ifsc_code: values.ifsc_code || null,
        notes: values.notes || null,
        advisor_id: values.advisor_id || null,
        advisor_notes: values.advisor_notes || null,
        advisor_commission: values.advisor_commission ?? null,
      };
      if (editing) {
        const { error } = await supabase.from("bank_accounts").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("bank_accounts").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["accounts"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(editing ? "Account updated" : "Account added");
      setOpen(false); setEditing(null); form.reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("bank_accounts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["accounts"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Account deleted");
      setDeleteId(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAdd = () => { setEditing(null); form.reset({ balance: 0 }); setOpen(true); };
  const openEdit = (a: Account) => {
    setEditing(a);
    form.reset({
      bank_name: a.bank_name, account_type: a.account_type ?? "",
      account_number: a.account_number ?? "", ifsc_code: a.ifsc_code ?? "",
      balance: a.balance, notes: a.notes ?? "",
      advisor_id: (a as any).advisor_id ?? undefined,
      advisor_notes: (a as any).advisor_notes ?? "",
      advisor_commission: (a as any).advisor_commission ?? undefined,
    });
    setOpen(true);
  };

  const filtered = useMemo(() => {
    if (!search) return accounts;
    const q = search.toLowerCase();
    return accounts.filter((a) => a.bank_name.toLowerCase().includes(q) || (a.account_number ?? "").includes(q));
  }, [accounts, search]);

  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);

  const byBank = accounts.map((a, i) => ({ name: a.bank_name.slice(0, 12), balance: a.balance, color: COLORS[i % COLORS.length] }));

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
            <PiggyBank className="h-7 w-7 text-emerald" /> Bank Accounts
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Consolidated view of all your bank accounts.</p>
        </div>
        <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
          <Plus className="mr-1.5 h-4 w-4" /> Add Account
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { label: "Total Accounts", value: String(accounts.length), icon: PiggyBank, tone: "primary" },
          { label: "Total Balance", value: inr(totalBalance), icon: Wallet, tone: "emerald" },
          { label: "Average Balance", value: accounts.length > 0 ? inr(totalBalance / accounts.length) : "—", icon: Wallet, tone: "primary" },
        ].map((c, i) => (
          <motion.div key={c.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">{c.label}</span>
              <span className={`grid h-8 w-8 place-items-center rounded-lg ${c.tone === "emerald" ? "bg-emerald/15 text-emerald" : "bg-primary/10 text-primary"}`}>
                <c.icon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-xl font-semibold">{c.value}</div>
          </motion.div>
        ))}
      </div>

      {accounts.length > 1 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="glass-card p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Balance by Account</h2>
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={byBank}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="name" fontSize={11} stroke="var(--color-muted-foreground)" />
                  <YAxis tickFormatter={(v) => compactINR(v)} fontSize={11} stroke="var(--color-muted-foreground)" />
                  <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                  <Bar dataKey="balance" name="Balance" radius={[6, 6, 0, 0]}>
                    {byBank.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="glass-card p-5">
            <h2 className="mb-4 font-display text-base font-semibold">Distribution</h2>
            <div className="h-56">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={byBank} dataKey="balance" innerRadius={45} outerRadius={75} paddingAngle={2}>
                    {byBank.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Legend />
                  <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search accounts…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {/* Account cards */}
      {filtered.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center gap-4 py-20 text-muted-foreground">
          <PiggyBank className="h-12 w-12 opacity-20" />
          <p className="text-sm">{accounts.length === 0 ? "No accounts yet." : "No results."}</p>
          {accounts.length === 0 && <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90"><Plus className="mr-1.5 h-4 w-4" /> Add Account</Button>}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((a, i) => (
            <motion.div key={a.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              className="glass-card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-semibold">{a.bank_name}</div>
                  {a.account_type && <Badge variant="secondary" className="mt-1 text-xs">{ACCOUNT_TYPES.find(t => t.value === a.account_type)?.label ?? a.account_type}</Badge>}
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(a)} className="h-7 w-7"><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => setDeleteId(a.id)} className="h-7 w-7 text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
              {a.account_number && (
                <div className="mt-2 font-mono text-xs text-muted-foreground">
                  ••••{a.account_number.slice(-4)}
                </div>
              )}
              {a.ifsc_code && <div className="text-xs text-muted-foreground">{a.ifsc_code}</div>}
              <div className="mt-3 font-display text-2xl font-semibold text-emerald">{inr(a.balance)}</div>
            </motion.div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditing(null); form.reset(); } }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Edit Account" : "Add Account"}</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit((v) => upsert.mutate(v))} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Bank Name *</Label>
                <Input {...form.register("bank_name")} placeholder="e.g. HDFC Bank" className="mt-1.5" />
                {form.formState.errors.bank_name && <p className="mt-1 text-xs text-destructive">{form.formState.errors.bank_name.message}</p>}
              </div>
              <div>
                <Label>Account Type</Label>
                <Select value={form.watch("account_type") ?? ""} onValueChange={(v) => form.setValue("account_type", v)}>
                  <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select type…" /></SelectTrigger>
                  <SelectContent>{ACCOUNT_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Balance (₹) *</Label>
                <Input {...form.register("balance")} type="number" step="0.01" className="mt-1.5" />
              </div>
              <div>
                <Label>Account Number</Label>
                <Input {...form.register("account_number")} className="mt-1.5" />
              </div>
              <div>
                <Label>IFSC Code</Label>
                <Input {...form.register("ifsc_code")} className="mt-1.5" />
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
                {upsert.isPending ? "Saving…" : editing ? "Update" : "Add Account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Account?</AlertDialogTitle><AlertDialogDescription>This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && remove.mutate(deleteId)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
