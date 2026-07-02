import { createFileRoute } from "@tanstack/react-router";
import { Shield } from "lucide-react";
import { ModulePlaceholder } from "@/components/module-placeholder";
export const Route = createFileRoute("/_authenticated/insurance")({
  head: () => ({ meta: [{ title: "Insurance — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <ModulePlaceholder icon={Shield} title="Insurance"
      description="Life, health, motor, property and term policies with premium tracking, renewal reminders and nominee details." />
  ),
});
