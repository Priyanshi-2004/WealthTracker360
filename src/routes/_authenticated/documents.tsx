import { createFileRoute } from "@tanstack/react-router";
import { FolderLock } from "lucide-react";
import { ModulePlaceholder } from "@/components/module-placeholder";
export const Route = createFileRoute("/_authenticated/documents")({
  head: () => ({ meta: [{ title: "Documents — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <ModulePlaceholder icon={FolderLock} title="Document Vault"
      description="Encrypted storage for PAN, Aadhaar, passports, policies, property papers, FD certificates, wills and more." />
  ),
});
