"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { dealSchema } from "@/lib/validations/schemas";
import { createDealAction, updateDealAction } from "@/actions/deals";
import {
  SALES_STAGES,
  type Company,
  type Contact,
  type Deal,
  type Member,
  type Package,
} from "@/types/database";
import { useWorkspace } from "@/components/layout/workspace-provider";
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

type FormValues = z.infer<typeof dealSchema>;

interface DealFormDialogProps {
  workspaceId: string;
  companies: Pick<Company, "id" | "name">[];
  contacts: Pick<Contact, "id" | "company_id" | "name" | "designation">[];
  members: Member[];
  packages: Pick<Package, "id" | "name" | "price">[];
  deal?: Deal;
  trigger?: React.ReactNode;
}

export function DealFormDialog({
  workspaceId,
  companies,
  contacts,
  members,
  packages,
  deal,
  trigger,
}: DealFormDialogProps) {
  const { role, member, workspace } = useWorkspace();
  const [open, setOpen] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(dealSchema),
    defaultValues: {
      company_id: deal?.company_id || companies[0]?.id || "",
      primary_contact_id: deal?.primary_contact_id || "",
      owner_member_id: deal?.owner_member_id || member.id,
      package_id: deal?.package_id || "",
      custom_package_name: deal?.custom_package_name || "",
      sales_stage: deal?.sales_stage || "prospect",
      amount_quoted: deal?.amount_quoted ?? 0,
      amount_negotiated: deal?.amount_negotiated ?? 0,
      amount_confirmed: deal?.amount_confirmed ?? 0,
      priority: deal?.priority || "medium",
      next_followup_date: deal?.next_followup_date || "",
      next_action: deal?.next_action || "",
      expected_close_date: deal?.expected_close_date || "",
      loss_reason: deal?.loss_reason || "",
      notes: deal?.notes || "",
    },
  });

  const selectedCompanyId = watch("company_id");
  const selectedStage = watch("sales_stage");

  const companyContacts = useMemo(
    () => contacts.filter((c) => c.company_id === selectedCompanyId),
    [contacts, selectedCompanyId]
  );

  const handlePackageChange = (pkgId: string) => {
    setValue("package_id", pkgId);
    const pkg = packages.find((p) => p.id === pkgId);
    if (pkg && Number(watch("amount_quoted")) === 0) {
      setValue("amount_quoted", Number(pkg.price) || 0);
    }
  };

  const onSubmit = async (values: FormValues) => {
    const res = deal
      ? await updateDealAction(workspaceId, deal.id, values)
      : await createDealAction(workspaceId, values);

    if (!res.success) {
      toast.error(res.error || "Could not save deal");
      return;
    }

    toast.success(deal ? "Deal updated" : "Deal added to pipeline");
    if (!deal) reset();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="navy" size="sm">
            <Plus className="h-4 w-4" />
            New Deal
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{deal ? "Edit Sponsorship Deal" : "Create Sponsorship Deal"}</DialogTitle>
          <DialogDescription>
            Track company outreach, negotiated package amounts, ownership, and follow-up dates.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="deal-company">Company *</Label>
              <select
                id="deal-company"
                {...register("company_id")}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm"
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
              <Label htmlFor="deal-contact">Primary Contact</Label>
              <select
                id="deal-contact"
                {...register("primary_contact_id")}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm"
              >
                <option value="">— None selected —</option>
                {companyContacts.map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct.name}
                    {ct.designation ? ` (${ct.designation})` : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="deal-stage">Pipeline Stage</Label>
              <select
                id="deal-stage"
                {...register("sales_stage")}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm"
              >
                {SALES_STAGES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="deal-pkg">Sponsorship Package</Label>
              <select
                id="deal-pkg"
                value={watch("package_id") || ""}
                onChange={(e) => handlePackageChange(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm"
              >
                <option value="">Custom / Unassigned</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="deal-owner">Deal Owner</Label>
              <select
                id="deal-owner"
                {...register("owner_member_id")}
                disabled={role === "member"}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm disabled:bg-slate-50"
              >
                {members
                  .filter((m) => m.role !== "viewer")
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.profile?.full_name || m.profile?.email || "Member"}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="deal-quoted">Quoted ({workspace.currency})</Label>
              <Input id="deal-quoted" type="number" min={0} step={500} {...register("amount_quoted")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deal-negotiated">Negotiated ({workspace.currency})</Label>
              <Input
                id="deal-negotiated"
                type="number"
                min={0}
                step={500}
                {...register("amount_negotiated")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deal-confirmed">Confirmed ({workspace.currency})</Label>
              <Input
                id="deal-confirmed"
                type="number"
                min={0}
                step={500}
                {...register("amount_confirmed")}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="deal-priority">Priority</Label>
              <select
                id="deal-priority"
                {...register("priority")}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deal-followup">Next Follow-Up Date</Label>
              <Input id="deal-followup" type="date" {...register("next_followup_date")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deal-close">Expected Close Date</Label>
              <Input id="deal-close" type="date" {...register("expected_close_date")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="deal-next-action">Next Scheduled Action</Label>
            <Input
              id="deal-next-action"
              placeholder="Send revised proposal deck & schedule call"
              {...register("next_action")}
            />
          </div>

          {selectedStage === "lost" && (
            <div className="space-y-1.5">
              <Label htmlFor="deal-loss">Loss Reason</Label>
              <Input
                id="deal-loss"
                placeholder="Q1 budget freeze / timing mismatch / competitor exclusivity"
                {...register("loss_reason")}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="deal-notes">Deal Notes</Label>
            <Textarea
              id="deal-notes"
              rows={3}
              placeholder="Negotiation terms, promised visibility, stakeholder context..."
              {...register("notes")}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="navy" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {deal ? "Save Deal" : "Create Deal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
