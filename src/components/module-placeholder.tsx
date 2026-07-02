import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

export function ModulePlaceholder({
  title,
  description,
  icon: Icon = Sparkles,
}: {
  title: string;
  description: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="glass-card flex flex-col items-start gap-4 p-8"
      >
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-emerald/15 text-emerald">
          <Icon className="h-6 w-6" />
        </span>
        <div>
          <h1 className="font-display text-3xl font-semibold">{title}</h1>
          <p className="mt-2 max-w-xl text-muted-foreground">{description}</p>
        </div>
        <div className="mt-2 rounded-lg border border-dashed border-border px-4 py-2 text-xs text-muted-foreground">
          Full module coming in the next build phase — the schema, permissions and dashboard rollups
          for this data are already live.
        </div>
      </motion.div>
    </div>
  );
}
