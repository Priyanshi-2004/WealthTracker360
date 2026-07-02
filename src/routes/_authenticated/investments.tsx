import { createFileRoute } from "@tanstack/react-router";
import { LineChart } from "lucide-react";
import { ModulePlaceholder } from "@/components/module-placeholder";
export const Route = createFileRoute("/_authenticated/investments")({
  head: () => ({ meta: [{ title: "Investments — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <ModulePlaceholder icon={LineChart} title="Investments"
      description="Mutual funds, stocks, FDs, PPF, NPS, bonds, gold, crypto and EPF — with SIP, folio, quantity, prices and nominee tracking." />
  ),
});
