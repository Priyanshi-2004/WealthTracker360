import { createFileRoute } from "@tanstack/react-router";
import { MarketingLayout } from "@/components/marketing-layout";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms & Conditions — WealthTracker 360" },
      { name: "description", content: "Terms of use for WealthTracker 360." },
      { property: "og:title", content: "Terms — WealthTracker 360" },
      { property: "og:description", content: "The rules of the road." },
    ],
  }),
  component: () => (
    <MarketingLayout>
      <article className="prose prose-neutral dark:prose-invert mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <h1 className="font-display">Terms &amp; Conditions</h1>
        <p>Last updated: {new Date().toLocaleDateString("en-IN")}.</p>
        <p>
          By using WealthTracker 360 you agree to our fair-use policy. We provide the tools; you are
          responsible for the accuracy of the data you enter and the financial decisions you make.
        </p>
      </article>
    </MarketingLayout>
  ),
});
