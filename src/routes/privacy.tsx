import { createFileRoute } from "@tanstack/react-router";
import { MarketingLayout } from "@/components/marketing-layout";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — WealthTracker 360" },
      { name: "description", content: "How WealthTracker 360 handles your data." },
      { property: "og:title", content: "Privacy Policy — WealthTracker 360" },
      { property: "og:description", content: "Data, security, and your rights." },
    ],
  }),
  component: () => (
    <MarketingLayout>
      <article className="prose prose-neutral dark:prose-invert mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <h1 className="font-display">Privacy Policy</h1>
        <p>Last updated: {new Date().toLocaleDateString("en-IN")}.</p>
        <p>
          WealthTracker 360 stores your financial data with row-level security, encrypted at rest.
          We never sell your data. You can export or delete your account any time.
        </p>
        <h2>Data we collect</h2>
        <p>Account details you provide (name, email), plus the financial records you enter or upload.</p>
        <h2>Your rights</h2>
        <p>You can request export or full deletion of your data by contacting support.</p>
      </article>
    </MarketingLayout>
  ),
});
