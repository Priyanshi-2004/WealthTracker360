import { createFileRoute } from "@tanstack/react-router";
import { MarketingLayout } from "@/components/marketing-layout";
import {
  LineChart, Shield, Home, Car, Landmark, Receipt, Target, Users,
  FolderLock, FileBarChart, Bell, Sparkles, PiggyBank, Wallet2,
} from "lucide-react";

export const Route = createFileRoute("/features")({
  head: () => ({
    meta: [
      { title: "Features — WealthTracker 360" },
      { name: "description", content: "Investments, insurance, loans, family, documents, AI insights and more." },
      { property: "og:title", content: "Features — WealthTracker 360" },
      { property: "og:description", content: "Every module you need to run a household's wealth like a portfolio." },
    ],
  }),
  component: Features,
});

const groups = [
  {
    title: "Wealth",
    items: [
      { icon: LineChart, name: "Investments", desc: "MF, stocks, FD, PPF, NPS, bonds, gold, crypto, EPF." },
      { icon: Shield, name: "Insurance", desc: "Life, health, motor, property, term with renewal alerts." },
      { icon: Home, name: "Properties", desc: "Purchase price, current value, rental income, loans linked." },
      { icon: Car, name: "Vehicles", desc: "RC, insurance, valuation, service history." },
      { icon: Landmark, name: "Loans", desc: "EMI tracker, outstanding, due-date reminders, analytics." },
      { icon: PiggyBank, name: "Bank Accounts", desc: "Multi-bank summary with statement uploads." },
      { icon: Receipt, name: "Expenses", desc: "Categorized spending, budgets, trends." },
      { icon: Target, name: "Goals", desc: "Emergency, home, retirement — with progress." },
    ],
  },
  {
    title: "Family & Vault",
    items: [
      { icon: Users, name: "Family Management", desc: "Members, relationships, permissions, invites." },
      { icon: FolderLock, name: "Document Vault", desc: "Encrypted storage for PAN, Aadhaar, policies, wills." },
      { icon: Bell, name: "Notifications", desc: "Renewals, SIP dates, EMI, FD maturity, deadlines." },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { icon: FileBarChart, name: "Reports", desc: "Net worth, investment, insurance, tax, annual — PDF & CSV." },
      { icon: Sparkles, name: "AI Insights", desc: "Financial health score, suggestions, risk assessment." },
      { icon: Wallet2, name: "Tax Planner", desc: "80C tracker, capital gains, annual tax summary." },
    ],
  },
];

function Features() {
  return (
    <MarketingLayout>
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <h1 className="font-display text-4xl font-semibold sm:text-5xl">Features</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          A complete wealth operating system — not another spreadsheet.
        </p>
        <div className="mt-16 space-y-16">
          {groups.map((g) => (
            <div key={g.title}>
              <h2 className="font-display text-2xl font-semibold">{g.title}</h2>
              <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {g.items.map((i) => (
                  <div key={i.name} className="glass-card p-6">
                    <span className="grid h-10 w-10 place-items-center rounded-lg bg-emerald/15 text-emerald">
                      <i.icon className="h-5 w-5" />
                    </span>
                    <div className="mt-4 font-semibold">{i.name}</div>
                    <div className="mt-1 text-sm text-muted-foreground">{i.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </MarketingLayout>
  );
}
