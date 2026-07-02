import { createFileRoute } from "@tanstack/react-router";
import { Home } from "lucide-react";
import { ModulePlaceholder } from "@/components/module-placeholder";
export const Route = createFileRoute("/_authenticated/properties")({
  head: () => ({ meta: [{ title: "Properties — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <ModulePlaceholder icon={Home} title="Properties"
      description="Track real-estate holdings, purchase vs current value, ownership percentage, linked loans and rental income." />
  ),
});
