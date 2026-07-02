import { createFileRoute } from "@tanstack/react-router";
import { PiggyBank } from "lucide-react";
import { ModulePlaceholder } from "@/components/module-placeholder";
export const Route = createFileRoute("/_authenticated/accounts")({
  head: () => ({ meta: [{ title: "Bank Accounts — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <ModulePlaceholder icon={PiggyBank} title="Bank Accounts"
      description="Consolidated view across banks with account type, IFSC, running balance and statement uploads." />
  ),
});
