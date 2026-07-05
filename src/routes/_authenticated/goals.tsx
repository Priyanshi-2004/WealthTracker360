import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Target, Plus, Pencil, Trash2, Search, TrendingUp, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { inr } from "@/lib/format";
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
import { differenceInMonths, format, parseISO } from "date-fns";

export const Route = createFileRoute("/_authenticated/goals")({
  head: () => ({ meta: [{ title: "Goals — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: GoalsPage,
});

const GOAL_TYPES = [
  { value: "emergency_fund", label: "Emergency Fund", emoji: "🛡️", color: "#10b981" },
  { value: "house", label: "House Purchase", emoji: "🏠", color: "#3b82f6" },
  { value: "car", label: "Car Purchase", emoji: "🚗", color: "#f59e0b" },
  { value: "education", label: "Education", emoji: "🎓", color: "#8b5cf6" },
  { value: "retirement", label: "Retirement", emoji: "🌅", color: "#ec4899" },
  { value: "vacation", label: "Vacation", emoji: "✈️", color: "#06b6d4" },
  { value: "other", label: "Other", emoji: "🎯", color: "#6b7280" },
] as const;

type GoalType = (typeof GOAL_TYPES)[number]["value"];

const schema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  type: z.enum(["emergency_fund", "house", "car", "education", "retirement", "vacation", "other"]),
  target_amount: z.coerce.number().min(1, "Target amount required"),
  current_amount: z.coerce.number().min(0),
  target_date: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

async function fetchGoals() {
  const { data, error } = await supabase.from("goals").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

type Goal = Awaited<ReturnType<typeof fetchGoals>>[number];

function suggestedMonthlySavings(goal: Goal): number | null {
  if (!goal.target_date) return null;
  const months = differenceInMonths(parseISO(goal.target_date), new Date());
  if (months <= 0) return null;
  const remaining = goal.target_amount - goal.current_amount;
  if (remaining <= 0) return null;
  return Math.ceil(remaining / months);
}

function GoalsPage() {
  const qc = useQueryClient();
  const { data: goals = [], isLoading } = useQuery({ queryKey: ["goals"], queryFn: fetchGoals });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");

  const form = useForm<FormValues>({ resolver: zodResolver(schema) });

  const upsert = useMutation({
    mutationFn: async (values: FormValues) => {
      const { data: u } = await supabase.auth.getUser();
      const payload = {
        ...values, owner_id: u.user!.id,
        target_date: values.target_date || null,
        notes: values.notes || null,
      };
      if (editing) {
        const { error } = await supabase.from("goals").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("goals").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
      toast.success(editing ? "Goal updated" : "Goal added");
      setOpen(false); setEditing(null); form.reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("goals").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["goals"] }); toast.success("Goal deleted"); setDeleteId(null); },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAdd = () => {
    setEditing(null);
    form.reset({ type: "emergency_fund", target_amount: 0, current_amount: 0 });
    setOpen(true);
  };
  const openEdit = (g: Goal) => {
    setEditing(g);
    form.reset({
      name: g.name, type: g.type as GoalType,
      target_amount: g.target_amount, current_amount: g.current_amount,
      target_date: g.target_date ?? "", notes: g.notes ?? "",
    });
    setOpen(true);
  };

  const filtered = useMemo(() => {
    let list = goals;
    if (filterType !== "all") list = list.filter((g) => g.type === filterType);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((g) => g.name.toLowerCase().includes(q));
    }
    return list;
  }, [goals, search, filterType]);

  const completed = goals.filter((g) => g.current_amount >= g.target_amount).length;
  const totalTarget = goals.reduce((s, g) => s + g.target_amount, 0);
  const totalSaved = goals.reduce((s, g) => s + g.current_amount, 0);

  if (isLoading) return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <Skeleton className="h-10 w-48" />
      <div className="grid gap-4 sm:grid-cols-3">{[1,2,3].map(n => <Skeleton key={n} className="h-28" />)}</div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold flex items-center gap-2">
            <Target className="h-7 w-7 text-emerald" /> Goals
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Set financial targets and track your progress.</p>
        </div>
        <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
          <Plus className="mr-1.5 h-4 w-4" /> Add Goal
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total Goals", value: String(goals.length), icon: Target, tone: "primary" },
          { label: "Completed", value: String(completed), icon: CheckCircle2, tone: "emerald" },
          { label: "Total Saved", value: `${inr(totalSaved)} / ${inr(totalTarget)}`, icon: TrendingUp, tone: "primary" },
        ].map((c, i) => (
          <motion.div key={c.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">{c.label}</span>
              <span className={`grid h-8 w-8 place-items-center rounded-lg ${c.tone === "emerald" ? "bg-emerald/15 text-emerald" : "bg-primary/10 text-primary"}`}>
                <c.icon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-lg font-semibold">{c.value}</div>
          </motion.div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search goals…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All Types" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {GOAL_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.emoji} {t.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center gap-4 py-20 text-muted-foreground">
          <Target className="h-12 w-12 opacity-20" />
          <p className="text-sm">{goals.length === 0 ? "No goals yet. Set your first goal!" : "No results."}</p>
          {goals.length === 0 && <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90"><Plus className="mr-1.5 h-4 w-4" /> Add Goal</Button>}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((g, i) => {
            const pct = g.target_amount > 0 ? Math.min(100, (g.current_amount / g.target_amount) * 100) : 0;
            const done = pct >= 100;
            const typeInfo = GOAL_TYPES.find((t) => t.value === g.type);
            const suggested = suggestedMonthlySavings(g);
            const monthsLeft = g.target_date ? Math.max(0, differenceInMonths(parseISO(g.target_date), new Date())) : null;
            return (
              <motion.div key={g.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                className={`glass-card p-5 ${done ? "ring-1 ring-emerald/40" : ""}`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{typeInfo?.emoji ?? "🎯"}</span>
                    <div>
                      <div className="font-semibold">{g.name}</div>
                      <Badge variant="secondary" className="mt-0.5 text-xs" style={{ backgroundColor: `${typeInfo?.color}20`, color: typeInfo?.color }}>
                        {typeInfo?.label ?? g.type}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(g)} className="h-7 w-7"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleteId(g.id)} className="h-7 w-7 text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{inr(g.current_amount)} saved</span>
                    <span className="font-semibold">{pct.toFixed(0)}%</span>
                  </div>
                  <Progress value={pct} className={`h-2 ${done ? "[&>div]:bg-emerald" : ""}`} />
                  <div className="text-right text-xs text-muted-foreground">of {inr(g.target_amount)}</div>
                </div>

                {done ? (
                  <div className="mt-3 flex items-center gap-1 text-xs font-medium text-emerald">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Goal achieved!
                  </div>
                ) : (
                  <div className="mt-3 space-y-0.5 text-xs text-muted-foreground">
                    {g.target_date && <div>Target: {format(parseISO(g.target_date), "d MMM yyyy")} {monthsLeft != null && `(${monthsLeft}mo left)`}</div>}
                    {suggested && <div className="text-emerald">Save ≈ {inr(suggested)}/month</div>}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditing(null); form.reset(); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Goal" : "Add Goal"}</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit((v) => upsert.mutate(v))} className="space-y-4">
            <div>
              <Label>Goal Name *</Label>
              <Input {...form.register("name")} placeholder="e.g. Emergency Fund" className="mt-1.5" />
              {form.formState.errors.name && <p className="mt-1 text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>
            <div>
              <Label>Type *</Label>
              <Select value={form.watch("type")} onValueChange={(v) => form.setValue("type", v as GoalType)}>
                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>{GOAL_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.emoji} {t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Target Amount (₹) *</Label>
                <Input {...form.register("target_amount")} type="number" min={1} step="0.01" className="mt-1.5" />
                {form.formState.errors.target_amount && <p className="mt-1 text-xs text-destructive">{form.formState.errors.target_amount.message}</p>}
              </div>
              <div>
                <Label>Current Savings (₹)</Label>
                <Input {...form.register("current_amount")} type="number" min={0} step="0.01" className="mt-1.5" />
              </div>
            </div>
            <div>
              <Label>Target Date</Label>
              <Input {...form.register("target_date")} type="date" className="mt-1.5" />
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea {...form.register("notes")} className="mt-1.5" rows={2} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setOpen(false); setEditing(null); form.reset(); }}>Cancel</Button>
              <Button type="submit" disabled={upsert.isPending} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                {upsert.isPending ? "Saving…" : editing ? "Update" : "Add Goal"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Goal?</AlertDialogTitle><AlertDialogDescription>This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && remove.mutate(deleteId)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
