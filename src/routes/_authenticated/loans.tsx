import { createFileRoute } from "@tanstack/react-router";
import { Landmark } from "lucide-react";
import { ModulePlaceholder } from "@/components/module-placeholder";
export const Route = createFileRoute("/_authenticated/loans")({
  head: () => ({ meta: [{ title: "Loans — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <ModulePlaceholder icon={Landmark} title="Loans"
      description="Home, personal, vehicle, education and business loans with EMI tracker, outstanding balance and due-date reminders." />
  ),
});
