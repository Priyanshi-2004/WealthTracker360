import { createFileRoute } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { ModulePlaceholder } from "@/components/module-placeholder";
export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({ meta: [{ title: "Notifications — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <ModulePlaceholder icon={Bell} title="Notifications"
      description="Renewals, SIP dates, EMI dues, FD maturities, goal deadlines and tax dates — in-app and email." />
  ),
});
