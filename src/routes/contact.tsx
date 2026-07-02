import { createFileRoute } from "@tanstack/react-router";
import { MarketingLayout } from "@/components/marketing-layout";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useState } from "react";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — WealthTracker 360" },
      { name: "description", content: "Get in touch with the WealthTracker 360 team." },
      { property: "og:title", content: "Contact — WealthTracker 360" },
      { property: "og:description", content: "Say hello." },
    ],
  }),
  component: Contact,
});

function Contact() {
  const [sending, setSending] = useState(false);
  return (
    <MarketingLayout>
      <section className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
        <h1 className="font-display text-4xl font-semibold sm:text-5xl">Contact us</h1>
        <p className="mt-3 text-muted-foreground">
          Questions, partnership ideas, or enterprise inquiries — we'd love to hear from you.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSending(true);
            setTimeout(() => {
              setSending(false);
              toast.success("Thanks! We'll be in touch shortly.");
              (e.target as HTMLFormElement).reset();
            }, 600);
          }}
          className="glass-card mt-10 space-y-5 p-6 sm:p-8"
        >
          <div>
            <Label htmlFor="name">Name</Label>
            <Input id="name" required maxLength={80} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" required maxLength={200} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="msg">Message</Label>
            <Textarea id="msg" required maxLength={2000} rows={5} className="mt-1.5" />
          </div>
          <Button type="submit" disabled={sending} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
            {sending ? "Sending…" : "Send message"}
          </Button>
        </form>
      </section>
    </MarketingLayout>
  );
}
