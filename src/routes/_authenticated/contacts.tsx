import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Users, Plus, Pencil, Trash2, Search, Phone, Mail, Building2,
  UserCheck, TrendingUp, Shield, Home, Landmark, PiggyBank, BarChart3,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { inr, compactINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { PROFESSIONS } from "@/components/advisor-section";

export const Route = createFileRoute("/_authenticated/contacts")({
  head: () => ({ meta: [{ title: "Professional Contacts — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: ContactsPage,
});

const schema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  profession: z.string().min(1, "Profession is required"),
  company_name: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  address: z.string().optional(),
  registration_number: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

async function fetchContacts() {
  const { data, error } = await supabase
    .from("professional_contacts")
    .select("*")
    .order("name");
  if (error) throw error;
  return data ?? [];
}

type Contact = Awaited<ReturnType<typeof fetchContacts>>[number];

async function fetchAssetBreakdown(contactId: string) {
  const [inv, ins, prop, loan, acct] = await Promise.all([
    supabase.from("investments").select("current_value, advisor_commission").eq("advisor_id", contactId),
    supabase.from("insurance_policies").select("sum_assured, advisor_commission").eq("advisor_id", contactId),
    supabase.from("properties").select("current_value, advisor_commission").eq("advisor_id", contactId),
    supabase.from("loans").select("principal, advisor_commission").eq("advisor_id", contactId),
    supabase.from("bank_accounts").select("balance, advisor_commission").eq("advisor_id", contactId),
  ]);
  return {
    investments: inv.data ?? [],
    insurance: ins.data ?? [],
    properties: prop.data ?? [],
    loans: loan.data ?? [],
    accounts: acct.data ?? [],
  };
}

const PROFESSION_COLORS: Record<string, string> = {
  "Financial Advisor": "#10b981",
  "Insurance Agent": "#3b82f6",
  "Real Estate Broker": "#f59e0b",
  "Relationship Manager": "#8b5cf6",
  "Chartered Accountant (CA)": "#06b6d4",
  "Wealth Manager": "#ec4899",
  "Bank Employee": "#f97316",
  "Tax Consultant": "#14b8a6",
  "Lawyer": "#eab308",
  "Self Managed": "#64748b",
  "Other": "#94a3b8",
};

function ContactCard({ contact, onEdit, onDelete, onView }: {
  contact: Contact;
  onEdit: () => void;
  onDelete: () => void;
  onView: () => void;
}) {
  const color = PROFESSION_COLORS[contact.profession] ?? "#94a3b8";
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card flex flex-col gap-3 p-5 cursor-pointer hover:ring-1 hover:ring-emerald/40 transition"
      onClick={onView}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold text-white"
            style={{ backgroundColor: color }}
          >
            {contact.name.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="font-semibold truncate">{contact.name}</div>
            <Badge variant="secondary" className="mt-0.5 text-xs" style={{ backgroundColor: `${color}20`, color }}>
              {contact.profession}
            </Badge>
          </div>
        </div>
        <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon" onClick={onEdit} className="h-7 w-7"><Pencil className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" onClick={onDelete} className="h-7 w-7 text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      </div>
      {contact.company_name && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Building2 className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{contact.company_name}</span>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {contact.phone && (
          <a href={`tel:${contact.phone}`} onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <Phone className="h-3.5 w-3.5" />{contact.phone}
          </a>
        )}
        {contact.email && (
          <a href={`mailto:${contact.email}`} onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <Mail className="h-3.5 w-3.5" />{contact.email}
          </a>
        )}
      </div>
      {contact.registration_number && (
        <div className="text-xs text-muted-foreground">Reg. No: {contact.registration_number}</div>
      )}
    </motion.div>
  );
}

function ContactProfileDialog({ contact, onClose }: { contact: Contact; onClose: () => void }) {
  const { data: assets, isLoading } = useQuery({
    queryKey: ["contact_assets", contact.id],
    queryFn: () => fetchAssetBreakdown(contact.id),
    enabled: !!contact.id,
  });

  const color = PROFESSION_COLORS[contact.profession] ?? "#94a3b8";
  const totalInv = assets?.investments.reduce((s, i) => s + (i.current_value ?? 0), 0) ?? 0;
  const totalIns = assets?.insurance.reduce((s, i) => s + (i.sum_assured ?? 0), 0) ?? 0;
  const totalProp = assets?.properties.reduce((s, p) => s + (p.current_value ?? 0), 0) ?? 0;
  const totalLoan = assets?.loans.reduce((s, l) => s + (l.principal ?? 0), 0) ?? 0;
  const totalAcct = assets?.accounts.reduce((s, a) => s + (a.balance ?? 0), 0) ?? 0;
  const totalCommission = [
    ...(assets?.investments ?? []), ...(assets?.insurance ?? []),
    ...(assets?.properties ?? []), ...(assets?.loans ?? []), ...(assets?.accounts ?? []),
  ].reduce((s, x) => s + (x.advisor_commission ?? 0), 0);

  const assetChartData = [
    { name: "Investments", value: totalInv, icon: TrendingUp, color: "#10b981" },
    { name: "Insurance", value: totalIns, icon: Shield, color: "#3b82f6" },
    { name: "Properties", value: totalProp, icon: Home, color: "#f59e0b" },
    { name: "Loans", value: totalLoan, icon: Landmark, color: "#ef4444" },
    { name: "Accounts", value: totalAcct, icon: PiggyBank, color: "#8b5cf6" },
  ].filter((d) => d.value > 0);

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full text-sm font-bold text-white"
              style={{ backgroundColor: color }}>
              {contact.name.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <div>{contact.name}</div>
              <Badge variant="secondary" className="mt-0.5 text-xs" style={{ backgroundColor: `${color}20`, color }}>
                {contact.profession}
              </Badge>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {/* Contact details */}
          <div className="grid gap-2 sm:grid-cols-2 text-sm">
            {contact.company_name && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Building2 className="h-4 w-4 shrink-0" />{contact.company_name}
              </div>
            )}
            {contact.phone && (
              <a href={`tel:${contact.phone}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                <Phone className="h-4 w-4 shrink-0" />{contact.phone}
              </a>
            )}
            {contact.email && (
              <a href={`mailto:${contact.email}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                <Mail className="h-4 w-4 shrink-0" />{contact.email}
              </a>
            )}
            {contact.registration_number && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <UserCheck className="h-4 w-4 shrink-0" />Reg: {contact.registration_number}
              </div>
            )}
          </div>
          {contact.address && (
            <div className="text-xs text-muted-foreground">{contact.address}</div>
          )}
          {contact.notes && (
            <div className="rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground">{contact.notes}</div>
          )}

          {/* Summary cards */}
          {isLoading ? (
            <div className="grid grid-cols-3 gap-3">{[1,2,3].map(n => <Skeleton key={n} className="h-16" />)}</div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Assets Managed", value: inr(totalInv + totalIns + totalProp + totalAcct), color: "emerald" },
                { label: "Total Items", value: String((assets?.investments.length ?? 0) + (assets?.insurance.length ?? 0) + (assets?.properties.length ?? 0) + (assets?.loans.length ?? 0) + (assets?.accounts.length ?? 0)), color: "primary" },
                { label: "Commission Earned", value: inr(totalCommission), color: "primary" },
              ].map((c) => (
                <div key={c.label} className="glass-card p-3 text-center">
                  <div className="text-xs text-muted-foreground">{c.label}</div>
                  <div className="mt-1 font-display font-semibold text-sm">{c.value}</div>
                </div>
              ))}
            </div>
          )}

          {/* Asset breakdown chart */}
          {assetChartData.length > 0 && (
            <div className="glass-card p-4">
              <h3 className="mb-3 text-sm font-semibold flex items-center gap-2">
                <BarChart3 className="h-4 w-4" /> Assets Managed by Module
              </h3>
              <div className="h-48">
                <ResponsiveContainer>
                  <BarChart data={assetChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="name" fontSize={11} stroke="var(--color-muted-foreground)" />
                    <YAxis tickFormatter={(v) => compactINR(v)} fontSize={11} stroke="var(--color-muted-foreground)" />
                    <Tooltip formatter={(v: number) => inr(v)}
                      contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {assetChartData.map((e, i) => <Cell key={i} fill={e.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ContactsPage() {
  const qc = useQueryClient();
  const { data: contacts = [], isLoading } = useQuery({ queryKey: ["professional_contacts"], queryFn: fetchContacts });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [viewContact, setViewContact] = useState<Contact | null>(null);
  const [search, setSearch] = useState("");
  const [filterProfession, setFilterProfession] = useState("all");

  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { profession: "Financial Advisor" } });

  const upsert = useMutation({
    mutationFn: async (values: FormValues) => {
      const { data: u } = await supabase.auth.getUser();
      const payload = {
        name: values.name, profession: values.profession,
        company_name: values.company_name || null, phone: values.phone || null,
        email: values.email || null, address: values.address || null,
        registration_number: values.registration_number || null, notes: values.notes || null,
        user_id: u.user!.id,
      };
      if (editing) {
        const { error } = await supabase.from("professional_contacts").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("professional_contacts").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["professional_contacts"] });
      toast.success(editing ? "Contact updated" : "Contact added");
      setOpen(false); setEditing(null); form.reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("professional_contacts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["professional_contacts"] });
      toast.success("Contact deleted"); setDeleteId(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAdd = () => { setEditing(null); form.reset({ profession: "Financial Advisor" }); setOpen(true); };
  const openEdit = (c: Contact) => {
    setEditing(c);
    form.reset({
      name: c.name, profession: c.profession, company_name: c.company_name ?? "",
      phone: c.phone ?? "", email: c.email ?? "", address: c.address ?? "",
      registration_number: c.registration_number ?? "", notes: c.notes ?? "",
    });
    setOpen(true);
  };

  const filtered = useMemo(() => {
    let list = contacts;
    if (filterProfession !== "all") list = list.filter((c) => c.profession === filterProfession);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((c) =>
        c.name.toLowerCase().includes(q) ||
        (c.company_name ?? "").toLowerCase().includes(q) ||
        (c.email ?? "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [contacts, search, filterProfession]);

  const byProfession = PROFESSIONS.map((p) => ({
    name: p.split(" ")[0],
    fullName: p,
    count: contacts.filter((c) => c.profession === p).length,
    color: PROFESSION_COLORS[p] ?? "#94a3b8",
  })).filter((p) => p.count > 0);

  if (isLoading) return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <Skeleton className="h-10 w-48" />
      <div className="grid gap-4 sm:grid-cols-3">{[1,2,3].map(n => <Skeleton key={n} className="h-28" />)}</div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold flex items-center gap-2">
            <Users className="h-7 w-7 text-emerald" /> Professional Network
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Track advisors, brokers, and managers across all your assets.</p>
        </div>
        <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
          <Plus className="mr-1.5 h-4 w-4" /> Add Contact
        </Button>
      </div>

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Contacts", value: String(contacts.length), icon: Users, tone: "primary" },
          { label: "Financial Advisors", value: String(contacts.filter(c => c.profession === "Financial Advisor" || c.profession === "Wealth Manager").length), icon: TrendingUp, tone: "emerald" },
          { label: "Insurance Agents", value: String(contacts.filter(c => c.profession === "Insurance Agent").length), icon: Shield, tone: "primary" },
          { label: "Property Brokers", value: String(contacts.filter(c => c.profession === "Real Estate Broker").length), icon: Home, tone: "primary" },
        ].map((c, i) => (
          <motion.div key={c.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">{c.label}</span>
              <span className={`grid h-8 w-8 place-items-center rounded-lg ${c.tone === "emerald" ? "bg-emerald/15 text-emerald" : "bg-primary/10 text-primary"}`}>
                <c.icon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 font-display text-xl font-semibold">{c.value}</div>
          </motion.div>
        ))}
      </div>

      {byProfession.length > 0 && (
        <div className="glass-card p-5">
          <h2 className="mb-4 font-display text-base font-semibold">Contacts by Profession</h2>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={byProfession} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis type="number" allowDecimals={false} fontSize={11} stroke="var(--color-muted-foreground)" />
                <YAxis dataKey="name" type="category" width={110} fontSize={11} stroke="var(--color-muted-foreground)" />
                <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                <Bar dataKey="count" name="Contacts" radius={[0, 6, 6, 0]}>
                  {byProfession.map((e, i) => <Cell key={i} fill={e.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name, company, email…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterProfession} onValueChange={setFilterProfession}>
          <SelectTrigger className="w-52"><SelectValue placeholder="All Professions" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Professions</SelectItem>
            {PROFESSIONS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center gap-4 py-20 text-muted-foreground">
          <Users className="h-12 w-12 opacity-20" />
          <p className="text-sm">{contacts.length === 0 ? "No contacts yet." : "No results."}</p>
          {contacts.length === 0 && (
            <Button size="sm" onClick={openAdd} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
              <Plus className="mr-1.5 h-4 w-4" /> Add First Contact
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <ContactCard
              key={c.id}
              contact={c}
              onEdit={() => openEdit(c)}
              onDelete={() => setDeleteId(c.id)}
              onView={() => setViewContact(c)}
            />
          ))}
        </div>
      )}

      {/* Profile viewer */}
      {viewContact && <ContactProfileDialog contact={viewContact} onClose={() => setViewContact(null)} />}

      {/* Add / Edit Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditing(null); form.reset(); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Edit Contact" : "Add Professional Contact"}</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit((v) => upsert.mutate(v))} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Full Name *</Label>
                <Input {...form.register("name")} placeholder="e.g. Rahul Sharma" className="mt-1.5" />
                {form.formState.errors.name && <p className="mt-1 text-xs text-destructive">{form.formState.errors.name.message}</p>}
              </div>
              <div>
                <Label>Profession *</Label>
                <Select value={form.watch("profession")} onValueChange={(v) => form.setValue("profession", v)}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>{PROFESSIONS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Company / Firm</Label>
                <Input {...form.register("company_name")} placeholder="e.g. ABC Financial" className="mt-1.5" />
              </div>
              <div>
                <Label>Phone</Label>
                <Input {...form.register("phone")} placeholder="+91 99999 00000" className="mt-1.5" />
              </div>
              <div>
                <Label>Email</Label>
                <Input {...form.register("email")} type="email" className="mt-1.5" />
                {form.formState.errors.email && <p className="mt-1 text-xs text-destructive">{form.formState.errors.email.message}</p>}
              </div>
              <div>
                <Label>Registration / License No.</Label>
                <Input {...form.register("registration_number")} className="mt-1.5" />
              </div>
              <div className="sm:col-span-2">
                <Label>Address</Label>
                <Input {...form.register("address")} className="mt-1.5" />
              </div>
              <div className="sm:col-span-2">
                <Label>Notes</Label>
                <Textarea {...form.register("notes")} rows={2} className="mt-1.5" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setOpen(false); setEditing(null); form.reset(); }}>Cancel</Button>
              <Button type="submit" disabled={upsert.isPending} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                {upsert.isPending ? "Saving…" : editing ? "Update" : "Add Contact"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Contact?</AlertDialogTitle><AlertDialogDescription>This will remove the contact. Assets linked to this advisor will lose the association but won't be deleted.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && remove.mutate(deleteId)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
