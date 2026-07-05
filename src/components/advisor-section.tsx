/**
 * AdvisorSection — "Purchased / Managed Through" section used in every
 * financial module form (Investments, Insurance, Properties, Loans, Accounts).
 *
 * Renders:
 *  - Advisor dropdown (existing professional contacts)
 *  - "Add New Professional" inline popup
 *  - Commission field
 *  - Notes field
 *  - Live contact preview card
 */
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { UserCheck, Plus, Phone, Mail, Building2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";

export const PROFESSIONS = [
  "Chartered Accountant (CA)",
  "Lawyer",
  "Financial Advisor",
  "Insurance Agent",
  "Real Estate Broker",
  "Relationship Manager",
  "Bank Employee",
  "Tax Consultant",
  "Wealth Manager",
  "Self Managed",
  "Other",
] as const;

export type ProfessionType = (typeof PROFESSIONS)[number];

export interface ProfessionalContact {
  id: string;
  name: string;
  profession: string;
  company_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  registration_number: string | null;
  notes: string | null;
}

const newContactSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  profession: z.string().min(1, "Profession is required"),
  company_name: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  address: z.string().optional(),
  registration_number: z.string().optional(),
  notes: z.string().optional(),
});

type NewContactFormValues = z.infer<typeof newContactSchema>;

export async function fetchContacts(): Promise<ProfessionalContact[]> {
  const { data, error } = await supabase
    .from("professional_contacts")
    .select("id,name,profession,company_name,phone,email,address,registration_number,notes")
    .order("name");
  if (error) throw error;
  return (data ?? []) as ProfessionalContact[];
}

interface AdvisorSectionProps {
  /** Currently selected advisor_id */
  advisorId: string | undefined;
  advisorNotes: string | undefined;
  advisorCommission: number | undefined;
  onAdvisorChange: (id: string | undefined) => void;
  onAdvisorNotesChange: (notes: string) => void;
  onAdvisorCommissionChange: (commission: number | undefined) => void;
}

export function AdvisorSection({
  advisorId,
  advisorNotes,
  advisorCommission,
  onAdvisorChange,
  onAdvisorNotesChange,
  onAdvisorCommissionChange,
}: AdvisorSectionProps) {
  const qc = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);

  const { data: contacts = [] } = useQuery({
    queryKey: ["professional_contacts"],
    queryFn: fetchContacts,
  });

  const selectedContact = contacts.find((c) => c.id === advisorId);

  const addForm = useForm<NewContactFormValues>({
    resolver: zodResolver(newContactSchema),
    defaultValues: { profession: "Financial Advisor" },
  });

  const createContact = useMutation({
    mutationFn: async (values: NewContactFormValues) => {
      const { data: u } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("professional_contacts")
        .insert({
          user_id: u.user!.id,
          name: values.name,
          profession: values.profession,
          company_name: values.company_name || null,
          phone: values.phone || null,
          email: values.email || null,
          address: values.address || null,
          registration_number: values.registration_number || null,
          notes: values.notes || null,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["professional_contacts"] });
      toast.success("Contact added");
      onAdvisorChange(data.id);
      setAddOpen(false);
      addForm.reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-3">
      <Separator />
      <div className="flex items-center gap-2">
        <UserCheck className="h-4 w-4 text-emerald" />
        <h3 className="text-sm font-semibold text-foreground">Purchased / Managed Through</h3>
      </div>

      {/* Advisor selector */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label>Select Professional</Label>
          <div className="mt-1.5 flex gap-2">
            <Select
              value={advisorId ?? "none"}
              onValueChange={(v) => onAdvisorChange(v === "none" ? undefined : v)}
            >
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Select advisor…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— None —</SelectItem>
                {contacts.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                    {c.company_name ? ` · ${c.company_name}` : ""}
                    <span className="ml-1 text-xs text-muted-foreground">({c.profession})</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAddOpen(true)}
              className="shrink-0"
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              New
            </Button>
          </div>
        </div>

        <div>
          <Label>Commission Paid (₹)</Label>
          <Input
            type="number"
            min={0}
            step="0.01"
            placeholder="0"
            className="mt-1.5"
            value={advisorCommission ?? ""}
            onChange={(e) =>
              onAdvisorCommissionChange(e.target.value ? Number(e.target.value) : undefined)
            }
          />
        </div>

        <div>
          <Label>Advisor Notes</Label>
          <Input
            placeholder="e.g. referred by bank branch"
            className="mt-1.5"
            value={advisorNotes ?? ""}
            onChange={(e) => onAdvisorNotesChange(e.target.value)}
          />
        </div>
      </div>

      {/* Preview card */}
      {selectedContact && (
        <div className="relative rounded-xl border border-emerald/30 bg-emerald/5 p-4">
          <button
            type="button"
            onClick={() => onAdvisorChange(undefined)}
            className="absolute right-2 top-2 rounded-full p-1 text-muted-foreground hover:text-foreground"
            aria-label="Remove advisor"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald/20 font-semibold text-emerald text-sm">
              {selectedContact.name.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold leading-snug">{selectedContact.name}</div>
              <Badge variant="secondary" className="mt-0.5 text-xs">
                {selectedContact.profession}
              </Badge>
              {selectedContact.company_name && (
                <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <Building2 className="h-3 w-3" />
                  {selectedContact.company_name}
                </div>
              )}
              <div className="mt-1 flex flex-wrap gap-3">
                {selectedContact.phone && (
                  <a
                    href={`tel:${selectedContact.phone}`}
                    className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <Phone className="h-3 w-3" />
                    {selectedContact.phone}
                  </a>
                )}
                {selectedContact.email && (
                  <a
                    href={`mailto:${selectedContact.email}`}
                    className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <Mail className="h-3 w-3" />
                    {selectedContact.email}
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add New Professional dialog */}
      <Dialog open={addOpen} onOpenChange={(v) => { setAddOpen(v); if (!v) addForm.reset(); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add New Professional Contact</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={addForm.handleSubmit((v) => createContact.mutate(v))}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Full Name *</Label>
                <Input {...addForm.register("name")} placeholder="e.g. Rahul Sharma" className="mt-1.5" />
                {addForm.formState.errors.name && (
                  <p className="mt-1 text-xs text-destructive">{addForm.formState.errors.name.message}</p>
                )}
              </div>
              <div>
                <Label>Profession *</Label>
                <Select
                  value={addForm.watch("profession")}
                  onValueChange={(v) => addForm.setValue("profession", v)}
                >
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PROFESSIONS.map((p) => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Company / Firm</Label>
                <Input {...addForm.register("company_name")} placeholder="e.g. ABC Financial" className="mt-1.5" />
              </div>
              <div>
                <Label>Phone</Label>
                <Input {...addForm.register("phone")} placeholder="+91 99999 00000" className="mt-1.5" />
              </div>
              <div>
                <Label>Email</Label>
                <Input {...addForm.register("email")} type="email" className="mt-1.5" />
                {addForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-destructive">{addForm.formState.errors.email.message}</p>
                )}
              </div>
              <div>
                <Label>Registration / License No.</Label>
                <Input {...addForm.register("registration_number")} className="mt-1.5" />
              </div>
              <div className="sm:col-span-2">
                <Label>Address</Label>
                <Input {...addForm.register("address")} className="mt-1.5" />
              </div>
              <div className="sm:col-span-2">
                <Label>Notes</Label>
                <Textarea {...addForm.register("notes")} rows={2} className="mt-1.5" />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => { setAddOpen(false); addForm.reset(); }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createContact.isPending}
                className="bg-emerald text-emerald-foreground hover:bg-emerald/90"
              >
                {createContact.isPending ? "Saving…" : "Add Contact"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
