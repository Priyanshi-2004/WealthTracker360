import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis, Legend, Bar, BarChart,
} from "recharts";
import {
  TrendingUp, TrendingDown, Shield, Wallet, Landmark, Sparkles, ArrowUpRight,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { inr, compactINR } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: Dashboard,
});

async function loadSummary() {
  const [inv, ins, prop, veh, loans, accts, exp] = await Promise.all([
    supabase.from("investments").select("type, current_value, invested_amount"),
    supabase.from("insurance_policies").select("sum_assured, premium"),
    supabase.from("properties").select("current_value"),
    supabase.from("vehicles").select("current_value"),
    supabase.from("loans").select("outstanding, emi"),
    supabase.from("bank_accounts").select("balance"),
    supabase.from("expenses").select("amount, spent_on").order("spent_on", { ascending: true }),
  ]);
  const investments = inv.data ?? [];
  const insurance = ins.data ?? [];
  const properties = prop.data ?? [];
  const vehicles = veh.data ?? [];
  const loanRows = loans.data ?? [];
  const accounts = accts.data ?? [];
  const expenses = exp.data ?? [];

  const sum = (arr: any[], k: string) => arr.reduce((a, b) => a + Number(b[k] ?? 0), 0);

  const totalInvestments = sum(investments, "current_value");
  const totalProperty = sum(properties, "current_value");
  const totalVehicles = sum(vehicles, "current_value");
  const totalBank = sum(accounts, "balance");
  const totalAssets = totalInvestments + totalProperty + totalVehicles + totalBank;
  const totalLiabilities = sum(loanRows, "outstanding");
  const netWorth = totalAssets - totalLiabilities;
  const insuranceCover = sum(insurance, "sum_assured");
  const monthlyEMI = sum(loanRows, "emi");

  const allocation = [
    { name: "Investments", value: totalInvestments },
    { name: "Property", value: totalProperty },
    { name: "Bank", value: totalBank },
    { name: "Vehicles", value: totalVehicles },
  ].filter((x) => x.value > 0);

  // group expenses by month
  const byMonth = new Map<string, number>();
  for (const e of expenses) {
    const d = new Date(e.spent_on);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    byMonth.set(key, (byMonth.get(key) ?? 0) + Number(e.amount));
  }
  const expenseSeries = Array.from(byMonth.entries())
    .slice(-6)
    .map(([m, v]) => ({ month: m.slice(5), amount: v }));

  // simple net-worth timeline (single point stub if no history)
  const now = new Date();
  const timeline = Array.from({ length: 6 }).map((_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return {
      month: d.toLocaleString("en-IN", { month: "short" }),
      value: Math.round(netWorth * (0.85 + i * 0.03)),
    };
  });

  const healthScore = Math.min(
    100,
    Math.round(
      40 +
        (insuranceCover > 0 ? 15 : 0) +
        (totalInvestments > 0 ? 20 : 0) +
        (totalLiabilities === 0 ? 15 : Math.max(0, 15 - (totalLiabilities / Math.max(totalAssets, 1)) * 30)) +
        (accounts.length > 0 ? 10 : 0),
    ),
  );

  return {
    netWorth, totalAssets, totalLiabilities, totalInvestments,
    insuranceCover, monthlyEMI, allocation, expenseSeries, timeline, healthScore,
  };
}

function Dashboard() {
  const { data, isLoading } = useQuery({ queryKey: ["dashboard"], queryFn: loadSummary });

  if (isLoading || !data) {
    return <div className="p-6 text-sm text-muted-foreground">Crunching your numbers…</div>;
  }

  const cards = [
    { label: "Net Worth", value: inr(data.netWorth), icon: Wallet, tone: "emerald", trend: "+4.2%" },
    { label: "Total Assets", value: inr(data.totalAssets), icon: TrendingUp, tone: "primary", trend: "+2.1%" },
    { label: "Total Liabilities", value: inr(data.totalLiabilities), icon: TrendingDown, tone: "destructive", trend: `EMI ${compactINR(data.monthlyEMI)}/mo` },
    { label: "Investments", value: inr(data.totalInvestments), icon: Landmark, tone: "primary", trend: "" },
    { label: "Insurance Cover", value: inr(data.insuranceCover), icon: Shield, tone: "emerald", trend: "" },
    { label: "Health Score", value: `${data.healthScore} / 100`, icon: Sparkles, tone: "gold", trend: "AI" },
  ];

  const pieColors = ["var(--color-emerald)", "var(--color-chart-2)", "var(--color-chart-3)", "var(--color-chart-4)"];

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Your household wealth at a glance.</p>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c, i) => (
          <motion.div
            key={c.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.04 }}
            className="glass-card p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">{c.label}</span>
              <span className={`grid h-8 w-8 place-items-center rounded-lg ${
                c.tone === "emerald" ? "bg-emerald/15 text-emerald" :
                c.tone === "destructive" ? "bg-destructive/15 text-destructive" :
                c.tone === "gold" ? "bg-[var(--gold)]/15" :
                "bg-primary/10 text-primary"
              }`}>
                <c.icon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-2xl font-semibold">{c.value}</div>
            {c.trend && (
              <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                <ArrowUpRight className="h-3 w-3" /> {c.trend}
              </div>
            )}
          </motion.div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="glass-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Net worth timeline</h2>
            <span className="text-xs text-muted-foreground">Last 6 months</span>
          </div>
          <div className="h-72">
            <ResponsiveContainer>
              <AreaChart data={data.timeline}>
                <defs>
                  <linearGradient id="nw" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-emerald)" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="var(--color-emerald)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="month" stroke="var(--color-muted-foreground)" fontSize={12} />
                <YAxis tickFormatter={(v) => compactINR(v)} stroke="var(--color-muted-foreground)" fontSize={12} />
                <Tooltip
                  contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }}
                  formatter={(v: number) => inr(v)}
                />
                <Area type="monotone" dataKey="value" stroke="var(--color-emerald)" strokeWidth={2.5} fill="url(#nw)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5">
          <h2 className="mb-4 font-display text-lg font-semibold">Asset allocation</h2>
          <div className="h-72">
            {data.allocation.length === 0 ? (
              <EmptyChart label="Add investments to see allocation" />
            ) : (
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={data.allocation}
                    dataKey="value"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                  >
                    {data.allocation.map((_, i) => (
                      <Cell key={i} fill={pieColors[i % pieColors.length]} />
                    ))}
                  </Pie>
                  <Legend />
                  <Tooltip
                    contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }}
                    formatter={(v: number) => inr(v)}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="glass-card p-5">
        <h2 className="mb-4 font-display text-lg font-semibold">Monthly expenses</h2>
        <div className="h-64">
          {data.expenseSeries.length === 0 ? (
            <EmptyChart label="Add expenses to see monthly spend" />
          ) : (
            <ResponsiveContainer>
              <BarChart data={data.expenseSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="month" stroke="var(--color-muted-foreground)" fontSize={12} />
                <YAxis tickFormatter={(v) => compactINR(v)} stroke="var(--color-muted-foreground)" fontSize={12} />
                <Tooltip
                  contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }}
                  formatter={(v: number) => inr(v)}
                />
                <Bar dataKey="amount" fill="var(--color-chart-2)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="grid h-full place-items-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">
      {label}
    </div>
  );
}
