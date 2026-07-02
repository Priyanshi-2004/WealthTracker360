import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { MarketingLayout } from "@/components/marketing-layout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — WealthTracker 360" },
      { name: "description", content: "Free forever for individuals. Premium and Enterprise for families." },
      { property: "og:title", content: "Pricing — WealthTracker 360" },
      { property: "og:description", content: "Simple pricing. Free plan available." },
    ],
  }),
  component: Pricing,
});

const tiers = [
  { name: "Free", price: "₹0", period: "forever", cta: "Get started",
    features: ["Individual account", "Up to 10 investments", "500 MB document vault", "Basic dashboard"] },
  { name: "Premium", price: "₹299", period: "/ month", featured: true, cta: "Start Premium",
    features: ["Everything in Free", "Unlimited investments", "Family management (5 members)", "10 GB vault", "AI health score & insights", "PDF & Excel reports", "Renewal & EMI notifications"] },
  { name: "Enterprise", price: "Custom", period: "billed annually", cta: "Contact sales",
    features: ["Everything in Premium", "Unlimited family members", "Advanced analytics", "Priority support", "Dedicated account manager", "Audit logs & SSO"] },
];

function Pricing() {
  return (
    <MarketingLayout>
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="font-display text-4xl font-semibold sm:text-5xl">Simple, fair pricing</h1>
          <p className="mt-3 text-muted-foreground">Start free. Upgrade when your household needs more.</p>
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {tiers.map((t) => (
            <div
              key={t.name}
              className={`glass-card relative flex flex-col p-8 ${t.featured ? "ring-2 ring-emerald" : ""}`}
            >
              {t.featured && (
                <span className="absolute -top-3 left-8 rounded-full bg-emerald px-3 py-1 text-xs font-semibold text-emerald-foreground">
                  Most popular
                </span>
              )}
              <div className="font-display text-lg font-semibold">{t.name}</div>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="font-display text-4xl font-semibold">{t.price}</span>
                <span className="text-sm text-muted-foreground">{t.period}</span>
              </div>
              <ul className="mt-6 space-y-3 text-sm">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                asChild
                className={`mt-8 ${t.featured ? "bg-emerald text-emerald-foreground hover:bg-emerald/90" : ""}`}
                variant={t.featured ? "default" : "outline"}
              >
                {t.name === "Enterprise" ? (
                  <Link to="/contact">{t.cta}</Link>
                ) : (
                  <Link to="/auth" search={{ mode: "signup" }}>{t.cta}</Link>
                )}
              </Button>
            </div>
          ))}
        </div>
      </section>
    </MarketingLayout>
  );
}
