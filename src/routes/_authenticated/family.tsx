import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Users, Plus, Pencil, Trash2, Search, UserPlus, Crown, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { format, parseISO } from "date-fns";

export const Route = createFileRoute("/_authenticated/family")({
  head: () => ({ meta: [{ title: "Family — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: FamilyPage,
});

const RELATIONSHIPS = ["self", "spouse", "parent", "child", "sibling", "grandparent", "grandchild", "other"] as const;

const memberSchema = z.object({
  full_name: z.string().min(1, "Name is required").max(200),
  relationship: z.string().optional(),
  date_of_birth: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  occupation: z.string().optional(),
  nominee_details: z.string().optional(),
  pan_number: z.string().optional(),
  aadhaar_number: z.string().optional(),
});

type MemberFormValues = z.infer<typeof memberSchema>;

const inviteSchema = z.object({
  email: z.string().email("Valid email required"),
});

type InviteFormValues = z.infer<typeof inviteSchema>;

async function fetchFamilyData() {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", u.user.id).single();

  let family = null;
  let members: any[] = [];
  let invites: any[] = [];

  if (profile?.account_type === "family") {
    // Find family where user is owner
    const { data: fam } = await supabase.from("families").select("*").eq("owner_id", u.user.id).maybeSingle();
    if (fam) {
      family = fam;
      const { data: mem } = await supabase.from("family_members").select("*").eq("family_id", fam.id).order("is_owner", { ascending: false });
      members = mem ?? [];
      const { data: inv } = await supabase.from("family_invites").select("*").eq("family_id", fam.id).order("created_at", { ascending: false });
      invites = inv ?? [];
    }
  }

  return { profile, family, members, invites, userId: u.user.id };
}

type FamilyData = Awaited<ReturnType<typeof fetchFamilyData>>;
type FamilyMember = FamilyData["members"][number];

function FamilyPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["family"], queryFn: fetchFamilyData });

  const [memberOpen, setMemberOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [search, setSearch] = useState("");

  const memberForm = useForm<MemberFormValues>({ resolver: zodResolver(memberSchema) });
  const inviteForm = useForm<InviteFormValues>({ resolver: zodResolver(inviteSchema) });

  const upsertMember = useMutation({
    mutationFn: async (values: MemberFormValues) => {
      if (!data?.family) throw new Error("No family found");
      const payload = {
        ...values,
        family_id: data.family.id,
        email: values.email || null,
        date_of_birth: values.date_of_birth || null,
        phone: values.phone || null,
        occupation: values.occupation || null,
        nominee_details: values.nominee_details || null,
        pan_number: values.pan_number || null,
        aadhaar_number: values.aadhaar_number || null,
        relationship: values.relationship || null,
      };
      if (editingMember) {
        const { error } = await supabase.from("family_members").update(payload).eq("id", editingMember.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("family_members").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["family"] });
      toast.success(editingMember ? "Member updated" : "Member added");
      setMemberOpen(false); setEditingMember(null); memberForm.reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeMember = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("family_members").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["family"] }); toast.success("Member removed"); setDeleteId(null); },
    onError: (e: Error) => toast.error(e.message),
  });

  const sendInvite = useMutation({
    mutationFn: async (values: InviteFormValues) => {
      if (!data?.family) throw new Error("No family found");
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("family_invites").insert({
        family_id: data.family.id,
        email: values.email,
        invited_by: u.user!.id,
        status: "pending",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["family"] });
      toast.success("Invite sent");
      setInviteOpen(false); inviteForm.reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAddMember = () => {
    setEditingMember(null);
    memberForm.reset({ relationship: "other" });
    setMemberOpen(true);
  };

  const openEditMember = (m: FamilyMember) => {
    setEditingMember(m);
    memberForm.reset({
      full_name: m.full_name, relationship: m.relationship ?? "other",
      date_of_birth: m.date_of_birth ?? "", phone: m.phone ?? "",
      email: m.email ?? "", occupation: m.occupation ?? "",
      nominee_details: m.nominee_details ?? "", pan_number: m.pan_number ?? "",
      aadhaar_number: m.aadhaar_number ?? "",
    });
    setMemberOpen(true);
  };

  const filteredMembers = useMemo(() => {
    if (!data?.members) return [];
    if (!search) return data.members;
    const q = search.toLowerCase();
    return data.members.filter((m) => m.full_name.toLowerCase().includes(q) || (m.email ?? "").toLowerCase().includes(q));
  }, [data?.members, search]);

  if (isLoading) return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
      <Skeleton className="h-10 w-48" />
      <div className="grid gap-4 sm:grid-cols-3">{[1,2,3].map(n => <Skeleton key={n} className="h-32" />)}</div>
    </div>
  );

  if (data?.profile?.account_type !== "family") {
    return (
      <div className="mx-auto max-w-xl p-4 sm:p-6">
        <div className="glass-card flex flex-col items-center gap-4 p-10 text-center">
          <Users className="h-12 w-12 text-emerald opacity-60" />
          <h2 className="font-display text-xl font-semibold">Individual Account</h2>
          <p className="text-sm text-muted-foreground">
            You're on an individual plan. Family management is available for family account types.
            You can upgrade your account type in Settings.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold flex items-center gap-2">
            <Users className="h-7 w-7 text-emerald" /> Family
            {data.family && <span className="text-muted-foreground">— {data.family.name}</span>}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage household members, KYC details and permissions.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setInviteOpen(true)}>
            <Mail className="mr-1.5 h-4 w-4" /> Invite
          </Button>
          {data.family && (
            <Button size="sm" onClick={openAddMember} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
              <UserPlus className="mr-1.5 h-4 w-4" /> Add Member
            </Button>
          )}
        </div>
      </div>

      {!data.family ? (
        <div className="glass-card flex flex-col items-center gap-4 p-10 text-center">
          <Users className="h-12 w-12 text-muted-foreground opacity-40" />
          <h2 className="font-display text-xl font-semibold">No Family Created</h2>
          <p className="text-sm text-muted-foreground">Complete onboarding to set up your family account.</p>
        </div>
      ) : (
        <Tabs defaultValue="members">
          <TabsList>
            <TabsTrigger value="members">Members ({data.members.length})</TabsTrigger>
            <TabsTrigger value="invites">Invites ({data.invites.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="members" className="space-y-4">
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search members…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>

            {filteredMembers.length === 0 ? (
              <div className="glass-card flex flex-col items-center justify-center gap-4 py-16 text-muted-foreground">
                <Users className="h-12 w-12 opacity-20" />
                <p className="text-sm">No members found.</p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {filteredMembers.map((m, i) => (
                  <motion.div key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                    className="glass-card p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarFallback className="bg-emerald/15 text-emerald font-semibold">
                            {m.full_name.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold">{m.full_name}</span>
                            {m.is_owner && <Crown className="h-3.5 w-3.5 text-amber-500" />}
                          </div>
                          {m.relationship && (
                            <Badge variant="secondary" className="mt-0.5 text-xs capitalize">{m.relationship}</Badge>
                          )}
                        </div>
                      </div>
                      {!m.is_owner && (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEditMember(m)} className="h-7 w-7"><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteId(m.id)} className="h-7 w-7 text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      )}
                    </div>
                    <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                      {m.email && <div>✉ {m.email}</div>}
                      {m.phone && <div>📞 {m.phone}</div>}
                      {m.date_of_birth && <div>🎂 {format(parseISO(m.date_of_birth), "d MMM yyyy")}</div>}
                      {m.occupation && <div>💼 {m.occupation}</div>}
                      {m.pan_number && <div>🪪 PAN: {m.pan_number}</div>}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="invites" className="space-y-4">
            {data.invites.length === 0 ? (
              <div className="glass-card flex flex-col items-center justify-center gap-4 py-16 text-muted-foreground">
                <Mail className="h-12 w-12 opacity-20" />
                <p className="text-sm">No invites sent yet.</p>
                <Button size="sm" variant="outline" onClick={() => setInviteOpen(true)}><Mail className="mr-1.5 h-4 w-4" /> Send Invite</Button>
              </div>
            ) : (
              <div className="glass-card overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border/60 bg-muted/30">
                      <th className="px-4 py-3 text-left font-medium">Email</th>
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-4 py-3 text-left font-medium">Sent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.invites.map((inv) => (
                      <tr key={inv.id} className="border-b border-border/40 hover:bg-muted/20">
                        <td className="px-4 py-3">{inv.email}</td>
                        <td className="px-4 py-3">
                          <Badge variant={inv.status === "accepted" ? "default" : "secondary"}
                            className={inv.status === "accepted" ? "bg-emerald/20 text-emerald" : inv.status === "pending" ? "bg-amber-500/20 text-amber-500" : ""}>
                            {inv.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{format(parseISO(inv.created_at), "d MMM yyyy")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      {/* Add/Edit Member Dialog */}
      <Dialog open={memberOpen} onOpenChange={(v) => { setMemberOpen(v); if (!v) { setEditingMember(null); memberForm.reset(); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>{editingMember ? "Edit Member" : "Add Family Member"}</DialogTitle></DialogHeader>
          <form onSubmit={memberForm.handleSubmit((v) => upsertMember.mutate(v))} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Full Name *</Label>
                <Input {...memberForm.register("full_name")} className="mt-1.5" />
                {memberForm.formState.errors.full_name && <p className="mt-1 text-xs text-destructive">{memberForm.formState.errors.full_name.message}</p>}
              </div>
              <div>
                <Label>Relationship</Label>
                <Select value={memberForm.watch("relationship") ?? "other"} onValueChange={(v) => memberForm.setValue("relationship", v)}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>{RELATIONSHIPS.map((r) => <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Date of Birth</Label>
                <Input {...memberForm.register("date_of_birth")} type="date" className="mt-1.5" />
              </div>
              <div>
                <Label>Phone</Label>
                <Input {...memberForm.register("phone")} type="tel" className="mt-1.5" />
              </div>
              <div>
                <Label>Email</Label>
                <Input {...memberForm.register("email")} type="email" className="mt-1.5" />
                {memberForm.formState.errors.email && <p className="mt-1 text-xs text-destructive">{memberForm.formState.errors.email.message}</p>}
              </div>
              <div>
                <Label>Occupation</Label>
                <Input {...memberForm.register("occupation")} className="mt-1.5" />
              </div>
              <div>
                <Label>PAN Number</Label>
                <Input {...memberForm.register("pan_number")} className="mt-1.5" maxLength={10} />
              </div>
              <div>
                <Label>Aadhaar Number</Label>
                <Input {...memberForm.register("aadhaar_number")} className="mt-1.5" maxLength={12} />
              </div>
              <div className="sm:col-span-2">
                <Label>Nominee Details</Label>
                <Input {...memberForm.register("nominee_details")} className="mt-1.5" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setMemberOpen(false); setEditingMember(null); memberForm.reset(); }}>Cancel</Button>
              <Button type="submit" disabled={upsertMember.isPending} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                {upsertMember.isPending ? "Saving…" : editingMember ? "Update" : "Add Member"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Invite Dialog */}
      <Dialog open={inviteOpen} onOpenChange={(v) => { setInviteOpen(v); if (!v) inviteForm.reset(); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Invite Family Member</DialogTitle></DialogHeader>
          <form onSubmit={inviteForm.handleSubmit((v) => sendInvite.mutate(v))} className="space-y-4">
            <div>
              <Label>Email Address *</Label>
              <Input {...inviteForm.register("email")} type="email" placeholder="member@example.com" className="mt-1.5" />
              {inviteForm.formState.errors.email && <p className="mt-1 text-xs text-destructive">{inviteForm.formState.errors.email.message}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setInviteOpen(false); inviteForm.reset(); }}>Cancel</Button>
              <Button type="submit" disabled={sendInvite.isPending} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                {sendInvite.isPending ? "Sending…" : "Send Invite"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Remove Member?</AlertDialogTitle><AlertDialogDescription>This will remove the member from your family.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && removeMember.mutate(deleteId)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
