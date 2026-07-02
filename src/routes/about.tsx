import { createFileRoute } from "@tanstack/react-router";
import { MarketingLayout } from "@/components/marketing-layout";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — WealthTracker 360" },
      { name: "description", content: "Why we built a wealth OS for individuals and families." },
      { property: "og:title", content: "About — WealthTracker 360" },
      { property: "og:description", content: "Our story and mission." },
    ],
  }),
  component: () => (
    <MarketingLayout>
      <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <h1 className="font-display text-4xl font-semibold sm:text-5xl">About</h1>
        <div className="prose prose-neutral dark:prose-invert mt-6 text-muted-foreground">
          <p className="text-lg">
            WealthTracker 360 exists because the average household's financial life lives in twelve
            different apps, four bank portals, and one heroic spreadsheet.
          </p>
          <p>
            We're building a calm, secure, family-first wealth operating system — a single place to
            see everything you own, everything you owe, and everything you're planning for.
          </p>
          <p>
            Built with modern web technology, encrypted at rest, and designed to feel more like
            Notion than a bank statement.
          </p>
        </div>
      </section>
    </MarketingLayout>
  ),
});
