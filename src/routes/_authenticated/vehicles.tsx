import { createFileRoute } from "@tanstack/react-router";
import { Car } from "lucide-react";
import { ModulePlaceholder } from "@/components/module-placeholder";
export const Route = createFileRoute("/_authenticated/vehicles")({
  head: () => ({ meta: [{ title: "Vehicles — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <ModulePlaceholder icon={Car} title="Vehicles"
      description="Cars, bikes and more with registration, purchase details, current value and insurance linkage." />
  ),
});
