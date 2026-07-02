import { createFileRoute } from "@tanstack/react-router";
import { FileBarChart } from "lucide-react";
import { ModulePlaceholder } from "@/components/module-placeholder";
export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "Reports — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <ModulePlaceholder icon={FileBarChart} title="Reports"
      description="Net worth, investment, insurance, family wealth, tax and annual reports — exportable as PDF, Excel and CSV." />
  ),
});
