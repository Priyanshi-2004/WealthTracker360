import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowRight, LineChart, Shield, Users, FolderLock, Sparkles, Target } from "lucide-react";
import { MarketingLayout } from "@/components/marketing-layout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  component: Landing,
});

const features = [
  { icon: LineChart, title: "All investments, one view", body: "Mutual funds, stocks, FDs, PPF, NPS, gold, crypto — tracked, valued, charted." },
  { icon: Shield, title: "Insurance on autopilot", body: "Never miss a renewal. Life, health, motor and property policies with reminders." },
  { icon: Users, title: "Built for families", body: "Bring parents, spouse, children into one wealth view with fine-grained permissions." },
  { icon: FolderLock, title: "Encrypted document vault", body: "PAN, Aadhaar, policies, wills, deeds — organized, searchable, secured." },
  { icon: Target, title: "Goals that add up", body: "Emergency fund, home, retirement — track progress against the money that funds them." },
  { icon: Sparkles, title: "AI financial health", body: "A living health score with real recommendations, not vanity metrics." },
];

function Landing() {
  return (
    <MarketingLayout>
      <section className="hero-surface relative overflow-hidden">
        <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mx-auto max-w-3xl text-center"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald" />
              Personal &amp; Family Wealth OS
            </span>
            <h1 className="mt-6 font-display text-4xl font-semibold leading-tight text-foreground sm:text-6xl">
              Your entire net worth. <span className="text-emerald">One serene dashboard.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
              WealthTracker 360 brings investments, insurance, property, loans, documents and family
              wealth together — with the polish of a Zerodha, the calm of a Notion.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                <Link to="/auth" search={{ mode: "signup" }}>
                  Start free <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/features">See features</Link>
              </Button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15 }}
            className="mx-auto mt-16 max-w-5xl"
          >
            <div className="glass-card grid grid-cols-2 gap-6 p-6 sm:grid-cols-4 sm:p-8">
              {[
                ["Net worth", "₹1.42 Cr"],
                ["Investments", "₹86.4 L"],
                ["Insurance cover", "₹2.5 Cr"],
                ["Health score", "82 / 100"],
              ].map(([k, v]) => (
                <div key={k}>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">{k}</div>
                  <div className="mt-2 font-display text-2xl font-semibold">{v}</div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-semibold sm:text-4xl">
            Everything wealth. Nothing spreadsheet.
          </h2>
          <p className="mt-3 text-muted-foreground">
            Modules for every corner of your financial life, designed to work together.
          </p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.5, delay: i * 0.05 }}
              className="glass-card p-6"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald/15 text-emerald">
                <f.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-display text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <div className="glass-card flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-12">
          <div>
            <h3 className="font-display text-2xl font-semibold sm:text-3xl">
              Ready to see your money clearly?
            </h3>
            <p className="mt-2 text-muted-foreground">Free forever plan. Upgrade when you outgrow it.</p>
          </div>
          <Button asChild size="lg" className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
            <Link to="/auth" search={{ mode: "signup" }}>Create your account</Link>
          </Button>
        </div>
      </section>
    </MarketingLayout>
  );
}
