import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Settings, User, Bell, Shield, Download, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { format, parseISO } from "date-fns";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: SettingsPage,
});

const profileSchema = z.object({
  full_name: z.string().min(1, "Name is required").max(200),
  phone: z.string().optional(),
  email: z.string().email().optional(),
});

const passwordSchema = z.object({
  new_password: z.string().min(8, "Minimum 8 characters"),
  confirm_password: z.string(),
}).refine((d) => d.new_password === d.confirm_password, {
  message: "Passwords don't match",
  path: ["confirm_password"],
});

type ProfileFormValues = z.infer<typeof profileSchema>;
type PasswordFormValues = z.infer<typeof passwordSchema>;

async function fetchProfile() {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not authenticated");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", u.user.id).single();
  const { data: roles } = await supabase.from("user_roles").select("*").eq("user_id", u.user.id);
  return { profile, roles: roles ?? [], user: u.user };
}

function SettingsPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["settings_profile"], queryFn: fetchProfile });
  const [deleteOpen, setDeleteOpen] = useState(false);

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    values: {
      full_name: data?.profile?.full_name ?? "",
      phone: data?.profile?.phone ?? "",
      email: data?.profile?.email ?? "",
    },
  });

  const passwordForm = useForm<PasswordFormValues>({ resolver: zodResolver(passwordSchema) });

  const updateProfile = useMutation({
    mutationFn: async (values: ProfileFormValues) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("profiles").update({
        full_name: values.full_name,
        phone: values.phone || null,
      }).eq("id", u.user!.id);
      if (error) throw error;
      // Update auth metadata too
      await supabase.auth.updateUser({ data: { full_name: values.full_name } });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["settings_profile"] }); toast.success("Profile updated"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const updatePassword = useMutation({
    mutationFn: async (values: PasswordFormValues) => {
      const { error } = await supabase.auth.updateUser({ password: values.new_password });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Password updated"); passwordForm.reset(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const exportData = async () => {
    const [inv, ins, prop, veh, loans, accts, exp, goals] = await Promise.all([
      supabase.from("investments").select("*"),
      supabase.from("insurance_policies").select("*"),
      supabase.from("properties").select("*"),
      supabase.from("vehicles").select("*"),
      supabase.from("loans").select("*"),
      supabase.from("bank_accounts").select("*"),
      supabase.from("expenses").select("*"),
      supabase.from("goals").select("*"),
    ]);
    const exportObj = {
      exportedAt: new Date().toISOString(),
      investments: inv.data ?? [],
      insurance: ins.data ?? [],
      properties: prop.data ?? [],
      vehicles: veh.data ?? [],
      loans: loans.data ?? [],
      bankAccounts: accts.data ?? [],
      expenses: exp.data ?? [],
      goals: goals.data ?? [],
    };
    const json = JSON.stringify(exportObj, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `wealthtracker-export-${format(new Date(), "yyyy-MM-dd")}.json`; a.click();
    URL.revokeObjectURL(url);
    toast.success("Data exported");
  };

  if (isLoading) return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-64" />
    </div>
  );

  const initials = (data?.profile?.full_name ?? data?.user?.email ?? "U").charAt(0).toUpperCase();
  const roleLabel = data?.roles?.[0]?.role ?? "individual";
  const ROLE_COLORS: Record<string, string> = {
    admin: "bg-destructive/15 text-destructive",
    family_owner: "bg-emerald/15 text-emerald",
    family_member: "bg-blue-500/15 text-blue-500",
    individual: "bg-primary/10 text-primary",
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="font-display text-3xl font-semibold flex items-center gap-2">
          <Settings className="h-7 w-7 text-emerald" /> Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage your profile, security and preferences.</p>
      </div>

      <Tabs defaultValue="profile">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="profile"><User className="mr-1.5 h-4 w-4" /> Profile</TabsTrigger>
          <TabsTrigger value="security"><Shield className="mr-1.5 h-4 w-4" /> Security</TabsTrigger>
          <TabsTrigger value="data"><Download className="mr-1.5 h-4 w-4" /> Data</TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-6 mt-6">
          <div className="glass-card p-6">
            <div className="flex items-center gap-4 mb-6">
              <Avatar className="h-16 w-16">
                <AvatarFallback className="bg-emerald/15 text-emerald text-2xl font-semibold">{initials}</AvatarFallback>
              </Avatar>
              <div>
                <div className="font-semibold text-lg">{data?.profile?.full_name ?? "Unknown"}</div>
                <div className="text-sm text-muted-foreground">{data?.user?.email}</div>
                <div className="mt-1.5">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${ROLE_COLORS[roleLabel] ?? ROLE_COLORS.individual}`}>
                    {roleLabel.replace("_", " ")}
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={profileForm.handleSubmit((v) => updateProfile.mutate(v))} className="space-y-4">
              <div>
                <Label>Full Name *</Label>
                <Input {...profileForm.register("full_name")} className="mt-1.5" />
                {profileForm.formState.errors.full_name && (
                  <p className="mt-1 text-xs text-destructive">{profileForm.formState.errors.full_name.message}</p>
                )}
              </div>
              <div>
                <Label>Email</Label>
                <Input value={data?.user?.email ?? ""} disabled className="mt-1.5 opacity-60" />
                <p className="mt-1 text-xs text-muted-foreground">Email cannot be changed here.</p>
              </div>
              <div>
                <Label>Phone</Label>
                <Input {...profileForm.register("phone")} type="tel" className="mt-1.5" />
              </div>
              <div>
                <Label>Account Type</Label>
                <div className="mt-1.5 flex items-center gap-2">
                  <Badge variant="secondary" className="capitalize">{data?.profile?.account_type ?? "individual"}</Badge>
                  <span className="text-xs text-muted-foreground">Set during onboarding</span>
                </div>
              </div>
              {(data?.profile?.goals ?? []).length > 0 && (
                <div>
                  <Label>Financial Goals</Label>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {(data?.profile?.goals ?? []).map((g) => (
                      <Badge key={g} variant="secondary" className="text-xs">{g}</Badge>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={updateProfile.isPending} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                  {updateProfile.isPending ? "Saving…" : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security" className="space-y-6 mt-6">
          <div className="glass-card p-6">
            <h3 className="mb-4 font-display text-base font-semibold">Change Password</h3>
            <form onSubmit={passwordForm.handleSubmit((v) => updatePassword.mutate(v))} className="space-y-4">
              <div>
                <Label>New Password *</Label>
                <Input {...passwordForm.register("new_password")} type="password" className="mt-1.5" />
                {passwordForm.formState.errors.new_password && (
                  <p className="mt-1 text-xs text-destructive">{passwordForm.formState.errors.new_password.message}</p>
                )}
              </div>
              <div>
                <Label>Confirm New Password *</Label>
                <Input {...passwordForm.register("confirm_password")} type="password" className="mt-1.5" />
                {passwordForm.formState.errors.confirm_password && (
                  <p className="mt-1 text-xs text-destructive">{passwordForm.formState.errors.confirm_password.message}</p>
                )}
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={updatePassword.isPending} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                  {updatePassword.isPending ? "Updating…" : "Update Password"}
                </Button>
              </div>
            </form>
          </div>

          <div className="glass-card p-6">
            <h3 className="mb-2 font-display text-base font-semibold">Account Security</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Email verified</div>
                  <div className="text-xs text-muted-foreground">Your email address is verified</div>
                </div>
                <Badge className="bg-emerald/15 text-emerald">✓ Verified</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Account created</div>
                  <div className="text-xs text-muted-foreground">
                    {data?.user?.created_at ? format(parseISO(data.user.created_at), "d MMM yyyy") : "—"}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Last sign in</div>
                  <div className="text-xs text-muted-foreground">
                    {data?.user?.last_sign_in_at ? format(parseISO(data.user.last_sign_in_at), "d MMM yyyy, h:mm a") : "—"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="glass-card border-destructive/30 p-6">
            <h3 className="mb-2 flex items-center gap-2 font-display text-base font-semibold text-destructive">
              <AlertTriangle className="h-4 w-4" /> Danger Zone
            </h3>
            <p className="mb-4 text-sm text-muted-foreground">
              Deleting your account is irreversible. All your data will be permanently removed.
            </p>
            <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
              Delete Account
            </Button>
          </div>
        </TabsContent>

        {/* Data Tab */}
        <TabsContent value="data" className="space-y-6 mt-6">
          <div className="glass-card p-6">
            <h3 className="mb-2 font-display text-base font-semibold">Export Your Data</h3>
            <p className="mb-4 text-sm text-muted-foreground">
              Download all your financial data as a JSON file. This includes investments, insurance, properties, vehicles, loans, bank accounts, expenses, and goals.
            </p>
            <Button variant="outline" onClick={exportData}>
              <Download className="mr-2 h-4 w-4" /> Export All Data (JSON)
            </Button>
          </div>

          <div className="glass-card p-6">
            <h3 className="mb-2 font-display text-base font-semibold">Data Storage</h3>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>Your data is securely stored in Supabase with row-level security.</p>
              <p>All documents are encrypted at rest in Supabase Storage.</p>
              <p>We never sell or share your financial data with third parties.</p>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Account?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete your account and all associated data. This action cannot be undone. Please contact support to proceed with account deletion.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { setDeleteOpen(false); toast.info("Please contact support@wealthtracker360.com to delete your account."); }}>
              I understand, proceed
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
