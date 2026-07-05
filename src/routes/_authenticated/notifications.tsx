import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, Check, CheckCheck, Trash2, Filter } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { formatDistanceToNow, parseISO } from "date-fns";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({ meta: [{ title: "Notifications — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: NotificationsPage,
});

const KIND_ICONS: Record<string, string> = {
  sip_due: "💰",
  emi_due: "🏦",
  insurance_renewal: "🛡️",
  fd_maturity: "📜",
  goal_deadline: "🎯",
  document_expiry: "📄",
  info: "ℹ️",
  warning: "⚠️",
  success: "✅",
};

const KIND_LABELS: Record<string, string> = {
  sip_due: "SIP Due",
  emi_due: "EMI Due",
  insurance_renewal: "Insurance Renewal",
  fd_maturity: "FD Maturity",
  goal_deadline: "Goal Deadline",
  document_expiry: "Document Expiry",
  info: "Info",
  warning: "Warning",
  success: "Success",
};

async function fetchNotifications() {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

type Notification = Awaited<ReturnType<typeof fetchNotifications>>[number];

function NotificationsPage() {
  const qc = useQueryClient();
  const { data: notifications = [], isLoading } = useQuery({ queryKey: ["notifications"], queryFn: fetchNotifications });
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [filterKind, setFilterKind] = useState("all");

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("user_id", u.user!.id)
        .is("read_at", null);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["notifications"] }); toast.success("All marked as read"); },
  });

  const deleteNotification = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notifications").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const clearAll = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("notifications").delete().eq("user_id", u.user!.id).not("read_at", "is", null);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["notifications"] }); toast.success("Read notifications cleared"); },
  });

  const filtered = useMemo(() => {
    let list = notifications;
    if (filter === "unread") list = list.filter((n) => !n.read_at);
    if (filter === "read") list = list.filter((n) => !!n.read_at);
    if (filterKind !== "all") list = list.filter((n) => n.kind === filterKind);
    return list;
  }, [notifications, filter, filterKind]);

  const unreadCount = notifications.filter((n) => !n.read_at).length;
  const kinds = Array.from(new Set(notifications.map((n) => n.kind)));

  if (isLoading) return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Skeleton className="h-10 w-48" />
      {[1,2,3,4].map(n => <Skeleton key={n} className="h-20" />)}
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold flex items-center gap-2">
            <Bell className="h-7 w-7 text-emerald" /> Notifications
            {unreadCount > 0 && (
              <Badge className="bg-emerald text-emerald-foreground">{unreadCount}</Badge>
            )}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Stay on top of reminders, due dates and alerts.</p>
        </div>
        <div className="flex gap-2">
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending}>
              <CheckCheck className="mr-1.5 h-4 w-4" /> Mark All Read
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => clearAll.mutate()} disabled={clearAll.isPending}>
            <Trash2 className="mr-1.5 h-4 w-4" /> Clear Read
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex rounded-lg border border-border overflow-hidden">
          {(["all", "unread", "read"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-xs font-medium transition capitalize ${filter === f ? "bg-emerald text-emerald-foreground" : "hover:bg-muted"}`}>
              {f}
            </button>
          ))}
        </div>
        {kinds.length > 1 && (
          <Select value={filterKind} onValueChange={setFilterKind}>
            <SelectTrigger className="w-44">
              <Filter className="mr-2 h-3.5 w-3.5" />
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {kinds.map((k) => <SelectItem key={k} value={k}>{KIND_ICONS[k] ?? "🔔"} {KIND_LABELS[k] ?? k}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center gap-4 py-20 text-muted-foreground">
          <BellOff className="h-12 w-12 opacity-20" />
          <p className="text-sm">
            {notifications.length === 0
              ? "You're all caught up — no notifications."
              : "No notifications match your filter."}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((n, i) => (
            <motion.div key={n.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}
              className={`glass-card flex items-start gap-4 p-4 transition ${!n.read_at ? "ring-1 ring-emerald/20" : "opacity-70"}`}>
              <span className="mt-0.5 text-xl">{KIND_ICONS[n.kind] ?? "🔔"}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className={`font-medium ${!n.read_at ? "" : "text-muted-foreground"}`}>{n.title}</span>
                    {!n.read_at && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-emerald" />}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {!n.read_at && (
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => markRead.mutate(n.id)} title="Mark as read">
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => deleteNotification.mutate(n.id)} title="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                {n.body && <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>}
                <div className="mt-2 flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">{KIND_LABELS[n.kind] ?? n.kind}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(parseISO(n.created_at), { addSuffix: true })}
                  </span>
                  {n.read_at && <span className="text-xs text-muted-foreground">• Read</span>}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
