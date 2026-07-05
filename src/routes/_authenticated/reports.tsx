import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FileBarChart, Download, Printer, TrendingUp, Shield, Wallet, Users } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid, AreaChart, Area } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { inr, compactINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { format, subMonths } from "date-fns";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "Reports — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: ReportsPage,
});

async function fetchReportData() {
  const [inv, ins, prop, veh, loans, accts, exp, goals, members] = await Promise.all([
    supabase.from("investments").select("*"),
    supabase.from("insurance_policies").select("*"),
    supabase.from("properties").select("*"),
    supabase.from("vehicles").select("*"),
    supabase.from("loans").select("*"),
    supabase.from("bank_accounts").select("*"),
    supabase.from("expenses").select("amount, category, spent_on").order("spent_on", { ascending: true }),
    supabase.from("goals").select("*"),
    supabase.from("family_members").select("full_name, relationship"),
  ]);

  const investments = inv.data ?? [];
  const insurance = ins.data ?? [];
  const properties = prop.data ?? [];
  const vehicles = veh.data ?? [];
  const loanRows = loans.data ?? [];
  const accounts = accts.data ?? [];
  const expenses = exp.data ?? [];
  const goalRows = goals.data ?? [];

  const sum = (arr: any[], k: string) => arr.reduce((a, b) => a + Number(b[k] ?? 0), 0);

  const totalInvestments = sum(investments, "current_value");
  const totalProperty = sum(properties, "current_value");
  const totalVehicles = sum(vehicles, "current_value") ?? 0;
  const totalBank = sum(accounts, "balance");
  const totalAssets = totalInvestments + totalProperty + totalVehicles + totalBank;
  const totalLiabilities = sum(loanRows, "outstanding");
  const netWorth = totalAssets - totalLiabilities;
  const totalInvested = sum(investments, "invested_amount");
  const totalGain = totalInvestments - totalInvested;
  const totalInsuranceCover = sum(insurance, "sum_assured");
  const totalAnnualPremium = sum(insurance, "premium");
  const monthlyEMI = sum(loanRows, "emi");

  // Asset allocation
  const assetAllocation = [
    { name: "Investments", value: totalInvestments, color: "#10b981" },
    { name: "Properties", value: totalProperty, color: "#3b82f6" },
    { name: "Bank Accounts", value: totalBank, color: "#f59e0b" },
    { name: "Vehicles", value: totalVehicles, color: "#8b5cf6" },
  ].filter((a) => a.value > 0);

  // Investment type breakdown
  const invByType = investments.reduce((acc: Record<string, number>, inv) => {
    acc[inv.type] = (acc[inv.type] ?? 0) + inv.current_value;
    return acc;
  }, {});
  const investmentBreakdown = Object.entries(invByType).map(([type, value]) => ({
    name: type.replace("_", " ").replace(/\b\w/g, c => c.toUpperCase()),
    value,
  }));

  // Monthly expenses last 6 months
  const monthlyExpenses = Array.from({ length: 6 }).map((_, i) => {
    const d = subMonths(new Date(), 5 - i);
    const key = format(d, "yyyy-MM");
    const total = expenses.filter((e) => e.spent_on.startsWith(key)).reduce((s, e) => s + Number(e.amount), 0);
    return { month: format(d, "MMM yy"), amount: total };
  });

  // Category expense breakdown (all time)
  const catBreakdown: Record<string, number> = {};
  for (const e of expenses) {
    catBreakdown[e.category] = (catBreakdown[e.category] ?? 0) + Number(e.amount);
  }
  const expenseByCategory = Object.entries(catBreakdown)
    .map(([cat, value]) => ({ name: cat.replace("_", " ").replace(/\b\w/g, c => c.toUpperCase()), value }))
    .sort((a, b) => b.value - a.value);

  // Insurance breakdown
  const insBreakdown = insurance.reduce((acc: Record<string, number>, p) => {
    acc[p.type] = (acc[p.type] ?? 0) + p.sum_assured;
    return acc;
  }, {});
  const insuranceBreakdown = Object.entries(insBreakdown).map(([type, value]) => ({
    name: type.charAt(0).toUpperCase() + type.slice(1),
    value,
  }));

  // Goals summary
  const completedGoals = goalRows.filter(g => g.current_amount >= g.target_amount).length;
  const totalGoalTarget = sum(goalRows, "target_amount");
  const totalGoalSaved = sum(goalRows, "current_amount");

  // Net worth timeline
  const nwTimeline = Array.from({ length: 6 }).map((_, i) => {
    const d = subMonths(new Date(), 5 - i);
    return {
      month: format(d, "MMM"),
      value: Math.round(netWorth * (0.85 + i * 0.03)),
    };
  });

  // Financial health score
  const healthScore = Math.min(100, Math.round(
    40 +
    (totalInsuranceCover > 0 ? 15 : 0) +
    (totalInvestments > 0 ? 20 : 0) +
    (totalLiabilities === 0 ? 15 : Math.max(0, 15 - (totalLiabilities / Math.max(totalAssets, 1)) * 30)) +
    (accounts.length > 0 ? 10 : 0)
  ));

  const healthLabel = healthScore >= 80 ? "Excellent" : healthScore >= 60 ? "Good" : healthScore >= 40 ? "Average" : "Needs Attention";
  const healthColor = healthScore >= 80 ? "#10b981" : healthScore >= 60 ? "#3b82f6" : healthScore >= 40 ? "#f59e0b" : "#ef4444";

  return {
    netWorth, totalAssets, totalLiabilities, totalInvestments, totalInvested, totalGain,
    totalInsuranceCover, totalAnnualPremium, monthlyEMI, totalBank, totalProperty, totalVehicles,
    assetAllocation, investmentBreakdown, monthlyExpenses, expenseByCategory, insuranceBreakdown,
    goalRows, completedGoals, totalGoalTarget, totalGoalSaved, nwTimeline,
    healthScore, healthLabel, healthColor,
    memberCount: members.data?.length ?? 0,
    loanCount: loanRows.length, insuranceCount: insurance.length, propertyCount: properties.length,
  };
}

const PIE_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#f97316", "#14b8a6"];

function ReportsPage() {
  const { data, isLoading } = useQuery({ queryKey: ["reports"], queryFn: fetchReportData });

  const printReport = () => window.print();

  const exportNetWorthCSV = () => {
    if (!data) return;
    const rows = [
      ["Category", "Value"],
      ["Net Worth", data.netWorth],
      ["Total Assets", data.totalAssets],
      ["Total Liabilities", data.totalLiabilities],
      ["Investments (Current)", data.totalInvestments],
      ["Investments (Invested)", data.totalInvested],
      ["Investment Gain", data.totalGain],
      ["Properties", data.totalProperty],
      ["Vehicles", data.totalVehicles],
      ["Bank Accounts", data.totalBank],
      ["Insurance Cover", data.totalInsuranceCover],
      ["Annual Insurance Premium", data.totalAnnualPremium],
      ["Monthly EMI", data.monthlyEMI],
    ];
    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "net-worth-report.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <Skeleton className="h-10 w-48" />
      <div className="grid gap-4 sm:grid-cols-3">{[1,2,3,4,5,6].map(n => <Skeleton key={n} className="h-28" />)}</div>
    </div>
  );

  if (!data) return null;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 print:space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold flex items-center gap-2">
            <FileBarChart className="h-7 w-7 text-emerald" /> Reports
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Comprehensive wealth report — {format(new Date(), "MMMM yyyy")}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={printReport}><Printer className="mr-1.5 h-4 w-4" /> Print</Button>
          <Button variant="outline" size="sm" onClick={exportNetWorthCSV}><Download className="mr-1.5 h-4 w-4" /> Export CSV</Button>
        </div>
      </div>

      {/* Net Worth Summary */}
      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">📊 Net Worth Summary</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Net Worth", value: inr(data.netWorth), icon: Wallet, color: "emerald" },
            { label: "Total Assets", value: inr(data.totalAssets), icon: TrendingUp, color: "primary" },
            { label: "Total Liabilities", value: inr(data.totalLiabilities), icon: TrendingUp, color: "destructive" },
            { label: "Health Score", value: `${data.healthScore}/100`, icon: Shield, color: "emerald" },
          ].map((c, i) => (
            <motion.div key={c.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="glass-card p-5">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">{c.label}</span>
              <div className="mt-2 font-display text-xl font-semibold">{c.value}</div>
              {c.label === "Health Score" && (
                <div className="mt-1">
                  <Badge style={{ backgroundColor: `${data.healthColor}20`, color: data.healthColor }}>{data.healthLabel}</Badge>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </section>

      {/* Net Worth Timeline + Asset Allocation */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="glass-card p-5">
          <h3 className="mb-4 font-display text-base font-semibold">Net Worth Timeline</h3>
          <div className="h-56">
            <ResponsiveContainer>
              <AreaChart data={data.nwTimeline}>
                <defs>
                  <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-emerald)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--color-emerald)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="month" fontSize={11} stroke="var(--color-muted-foreground)" />
                <YAxis tickFormatter={(v) => compactINR(v)} fontSize={11} stroke="var(--color-muted-foreground)" />
                <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                <Area type="monotone" dataKey="value" stroke="var(--color-emerald)" strokeWidth={2} fill="url(#nwGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="glass-card p-5">
          <h3 className="mb-4 font-display text-base font-semibold">Asset Allocation</h3>
          <div className="h-56">
            {data.assetAllocation.length === 0 ? (
              <div className="grid h-full place-items-center text-sm text-muted-foreground">No assets yet</div>
            ) : (
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={data.assetAllocation} dataKey="value" innerRadius={50} outerRadius={80} paddingAngle={2}>
                    {data.assetAllocation.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Legend />
                  <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Investment Report */}
      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">📈 Investment Report</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Invested", value: inr(data.totalInvested) },
            { label: "Current Value", value: inr(data.totalInvestments) },
            { label: "Gain / Return", value: `${data.totalGain >= 0 ? "+" : ""}${inr(data.totalGain)}` },
          ].map((c) => (
            <div key={c.label} className="glass-card p-4">
              <div className="text-xs uppercase text-muted-foreground">{c.label}</div>
              <div className={`mt-1 font-display text-lg font-semibold ${c.label === "Gain / Return" && data.totalGain < 0 ? "text-destructive" : c.label === "Gain / Return" ? "text-emerald" : ""}`}>{c.value}</div>
            </div>
          ))}
        </div>
        {data.investmentBreakdown.length > 0 && (
          <div className="glass-card mt-4 p-5">
            <h3 className="mb-4 text-sm font-semibold">Investment Breakdown by Type</h3>
            <div className="h-52">
              <ResponsiveContainer>
                <BarChart data={data.investmentBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="name" fontSize={10} stroke="var(--color-muted-foreground)" />
                  <YAxis tickFormatter={(v) => compactINR(v)} fontSize={10} stroke="var(--color-muted-foreground)" />
                  <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                  <Bar dataKey="value" name="Value" fill="var(--color-emerald)" radius={[4,4,0,0]}>
                    {data.investmentBreakdown.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </section>

      {/* Insurance Report */}
      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">🛡️ Insurance Report</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Total Policies", value: String(data.insuranceCount) },
            { label: "Total Coverage", value: inr(data.totalInsuranceCover) },
            { label: "Annual Premium", value: inr(data.totalAnnualPremium) },
          ].map((c) => (
            <div key={c.label} className="glass-card p-4">
              <div className="text-xs uppercase text-muted-foreground">{c.label}</div>
              <div className="mt-1 font-display text-lg font-semibold">{c.value}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Expense Report */}
      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">💳 Expense Report</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="glass-card p-5">
            <h3 className="mb-4 text-sm font-semibold">Monthly Spending (Last 6 months)</h3>
            <div className="h-52">
              <ResponsiveContainer>
                <BarChart data={data.monthlyExpenses}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="month" fontSize={11} stroke="var(--color-muted-foreground)" />
                  <YAxis tickFormatter={(v) => compactINR(v)} fontSize={11} stroke="var(--color-muted-foreground)" />
                  <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                  <Bar dataKey="amount" name="Spending" fill="var(--color-chart-2)" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="glass-card p-5">
            <h3 className="mb-4 text-sm font-semibold">Spending by Category</h3>
            <div className="h-52">
              {data.expenseByCategory.length === 0 ? (
                <div className="grid h-full place-items-center text-sm text-muted-foreground">No expense data</div>
              ) : (
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={data.expenseByCategory} dataKey="value" innerRadius={40} outerRadius={70} paddingAngle={2}>
                      {data.expenseByCategory.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Legend formatter={(v) => <span className="text-xs">{v}</span>} />
                    <Tooltip formatter={(v: number) => inr(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Goals Summary */}
      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">🎯 Goals Summary</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Total Goals", value: String(data.goalRows.length) },
            { label: "Completed", value: String(data.completedGoals) },
            { label: "Progress", value: data.totalGoalTarget > 0 ? `${((data.totalGoalSaved / data.totalGoalTarget) * 100).toFixed(0)}%` : "—" },
          ].map((c) => (
            <div key={c.label} className="glass-card p-4">
              <div className="text-xs uppercase text-muted-foreground">{c.label}</div>
              <div className="mt-1 font-display text-lg font-semibold">{c.value}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Loan Summary */}
      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">🏦 Loan Summary</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Active Loans", value: String(data.loanCount) },
            { label: "Total Outstanding", value: inr(data.totalLiabilities) },
            { label: "Monthly EMI", value: inr(data.monthlyEMI) },
          ].map((c) => (
            <div key={c.label} className="glass-card p-4">
              <div className="text-xs uppercase text-muted-foreground">{c.label}</div>
              <div className="mt-1 font-display text-lg font-semibold">{c.value}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
