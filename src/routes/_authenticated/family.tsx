import { createFileRoute } from "@tanstack/react-router";
import { Users } from "lucide-react";
import { ModulePlaceholder } from "@/components/module-placeholder";
export const Route = createFileRoute("/_authenticated/family")({
  head: () => ({ meta: [{ title: "Family — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <ModulePlaceholder icon={Users} title="Family"
      description="Household members with relationships, KYC (PAN/Aadhaar), nominee details and permission management." />
  ),
});
