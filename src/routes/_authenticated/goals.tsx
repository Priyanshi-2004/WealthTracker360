import { createFileRoute } from "@tanstack/react-router";
import { Target } from "lucide-react";
import { ModulePlaceholder } from "@/components/module-placeholder";
export const Route = createFileRoute("/_authenticated/goals")({
  head: () => ({ meta: [{ title: "Goals — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <ModulePlaceholder icon={Target} title="Goals"
      description="Emergency fund, home purchase, education, retirement — with progress bars and investment suggestions." />
  ),
});
