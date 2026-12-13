"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { contactSchema } from "@/lib/validations/schemas";
import { createContactAction, updateContactAction } from "@/actions/contacts";
import type { Company, Contact } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type FormValues = z.infer<typeof contactSchema>;

interface ContactFormDialogProps {
  workspaceId: string;
  companies: Pick<Company, "id" | "name">[];
  defaultCompanyId?: string;
  contact?: Contact;
  trigger?: React.ReactNode;
}

export function ContactFormDialog({
  workspaceId,
  companies,
  defaultCompanyId,
  contact,
  trigger,
}: ContactFormDialogProps) {
  const [open, setOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      company_id: contact?.company_id || defaultCompanyId || companies[0]?.id || "",
      name: contact?.name || "",
      designation: contact?.designation || "",
      department: contact?.department || "",
      email: contact?.email || "",
      phone: contact?.phone || "",
      linkedin_url: contact?.linkedin_url || "",
      source: contact?.source || "",
      verification_status: contact?.verification_status || "unverified",
      notes: contact?.notes || "",
    },
  });

  const onSubmit = async (values: FormValues) => {
    const res = contact
      ? await updateContactAction(workspaceId, contact.id, values)
      : await createContactAction(workspaceId, values);

    if (!res.success) {
      toast.error(res.error || "Could not save contact");
      return;
    }

    toast.success(contact ? "Contact updated" : "Contact added");
    if (!contact) reset();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="navy" size="sm">
            <Plus className="h-4 w-4" />
            Add Contact
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{contact ? "Edit Contact" : "Add Sponsor Contact"}</DialogTitle>
          <DialogDescription>
            Store decision-maker details. LinkedIn URLs are saved as plain text references only.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ct-company">Company *</Label>
              <select
                id="ct-company"
                {...register("company_id")}
                disabled={Boolean(defaultCompanyId && !contact)}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm disabled:bg-slate-50"
              >
                <option value="">Select company...</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.company_id && (
                <p className="text-xs text-rose-600">{errors.company_id.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ct-name">Full Name *</Label>
              <Input id="ct-name" placeholder="Neha Kapoor" {...register("name")} />
              {errors.name && <p className="text-xs text-rose-600">{errors.name.message}</p>}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ct-desig">Designation</Label>
              <Input id="ct-desig" placeholder="VP Brand Marketing" {...register("designation")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ct-dept">Department</Label>
              <Input id="ct-dept" placeholder="Marketing / Partnerships" {...register("department")} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ct-email">Email</Label>
              <Input id="ct-email" type="email" placeholder="neha@company.com" {...register("email")} />
              {errors.email && <p className="text-xs text-rose-600">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ct-phone">Phone / WhatsApp</Label>
              <Input id="ct-phone" placeholder="+91 98201 11001" {...register("phone")} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ct-linkedin">LinkedIn URL (plain text)</Label>
              <Input
                id="ct-linkedin"
                placeholder="https://linkedin.com/in/username"
                {...register("linkedin_url")}
              />
              {errors.linkedin_url && (
                <p className="text-xs text-rose-600">{errors.linkedin_url.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ct-status">Verification Status</Label>
              <select
                id="ct-status"
                {...register("verification_status")}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm"
              >
                <option value="unverified">Unverified</option>
                <option value="verified">Verified</option>
                <option value="bounced">Bounced</option>
                <option value="outdated">Outdated</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ct-source">Source</Label>
            <Input id="ct-source" placeholder="Alumni Referral / Past Edition" {...register("source")} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ct-notes">Notes</Label>
            <Textarea id="ct-notes" rows={2} placeholder="Communication preferences..." {...register("notes")} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="navy" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {contact ? "Save Contact" : "Add Contact"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
