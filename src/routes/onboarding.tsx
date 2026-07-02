import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Users, User, Check } from "lucide-react";

export const Route = createFileRoute("/onboarding")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  head: () => ({ meta: [{ title: "Welcome — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: Onboarding,
});

const goalOptions = [
  "Wealth Management",
  "Retirement Planning",
  "Tax Planning",
  "Insurance Tracking",
  "Investment Tracking",
];

function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [accountType, setAccountType] = useState<"individual" | "family">("individual");
  const [familyName, setFamilyName] = useState("");
  const [goals, setGoals] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const toggleGoal = (g: string) =>
    setGoals((s) => (s.includes(g) ? s.filter((x) => x !== g) : [...s, g]));

  const finish = async () => {
    setSaving(true);
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { error } = await supabase
      .from("profiles")
      .update({ account_type: accountType, goals, onboarded: true })
      .eq("id", u.user.id);
    if (error) { setSaving(false); return toast.error(error.message); }

    if (accountType === "family" && familyName) {
      const { data: fam, error: fErr } = await supabase
        .from("families")
        .insert({ owner_id: u.user.id, name: familyName })
        .select()
        .single();
      if (!fErr && fam) {
        await supabase.from("family_members").insert({
          family_id: fam.id,
          user_id: u.user.id,
          full_name: u.user.user_metadata?.full_name ?? u.user.email ?? "Owner",
          is_owner: true,
          relationship: "self",
          email: u.user.email,
        });
      }
    }
    setSaving(false);
    toast.success("You're all set");
    navigate({ to: "/dashboard", replace: true });
  };

  return (
    <div className="hero-surface min-h-screen px-4 py-16">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 flex items-center gap-2">
          {[1, 2, 3].map((s) => (
            <div key={s} className={`h-1.5 flex-1 rounded-full ${s <= step ? "bg-emerald" : "bg-muted"}`} />
          ))}
        </div>
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="glass-card p-8"
        >
          {step === 1 && (
            <>
              <h1 className="font-display text-2xl font-semibold">Choose your account type</h1>
              <p className="mt-2 text-sm text-muted-foreground">You can invite family later either way.</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <TypeCard
                  active={accountType === "individual"}
                  onClick={() => setAccountType("individual")}
                  icon={<User />}
                  title="Individual"
                  desc="Just me. My investments, my goals."
                />
                <TypeCard
                  active={accountType === "family"}
                  onClick={() => setAccountType("family")}
                  icon={<Users />}
                  title="Family"
                  desc="Household net worth across members."
                />
              </div>
              <div className="mt-8 flex justify-end">
                <Button onClick={() => setStep(2)} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                  Continue
                </Button>
              </div>
            </>
          )}
          {step === 2 && (
            <>
              <h1 className="font-display text-2xl font-semibold">
                {accountType === "family" ? "Name your family" : "A little about you"}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {accountType === "family"
                  ? "You can add members after setup."
                  : "You can skip this and edit later."}
              </p>
              {accountType === "family" && (
                <div className="mt-6">
                  <Label htmlFor="familyName">Family name</Label>
                  <Input
                    id="familyName"
                    className="mt-1.5"
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    placeholder="The Sharma Family"
                    maxLength={80}
                  />
                </div>
              )}
              <div className="mt-8 flex justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
                <Button onClick={() => setStep(3)} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                  Continue
                </Button>
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <h1 className="font-display text-2xl font-semibold">What matters most right now?</h1>
              <p className="mt-2 text-sm text-muted-foreground">Pick any that apply. We'll tune your dashboard.</p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {goalOptions.map((g) => {
                  const active = goals.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => toggleGoal(g)}
                      className={`flex items-center justify-between rounded-xl border p-4 text-left text-sm transition ${
                        active ? "border-emerald bg-emerald/10 text-foreground" : "border-border hover:bg-accent"
                      }`}
                    >
                      {g}
                      {active && <Check className="h-4 w-4 text-emerald" />}
                    </button>
                  );
                })}
              </div>
              <div className="mt-8 flex justify-between">
                <Button variant="ghost" onClick={() => setStep(2)}>Back</Button>
                <Button
                  onClick={finish}
                  disabled={saving}
                  className="bg-emerald text-emerald-foreground hover:bg-emerald/90"
                >
                  {saving ? "Saving…" : "Enter dashboard"}
                </Button>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
}

function TypeCard({
  active, onClick, icon, title, desc,
}: { active: boolean; onClick: () => void; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-start gap-3 rounded-2xl border p-5 text-left transition ${
        active ? "border-emerald bg-emerald/10" : "border-border hover:bg-accent"
      }`}
    >
      <span className={`grid h-10 w-10 place-items-center rounded-lg ${active ? "bg-emerald text-emerald-foreground" : "bg-muted"}`}>
        {icon}
      </span>
      <div>
        <div className="font-semibold">{title}</div>
        <div className="mt-1 text-xs text-muted-foreground">{desc}</div>
      </div>
    </button>
  );
}
