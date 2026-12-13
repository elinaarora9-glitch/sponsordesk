"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { companySchema } from "@/lib/validations/schemas";
import { createCompanyAction, updateCompanyAction } from "@/actions/companies";
import type { Company } from "@/types/database";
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

type FormValues = z.infer<typeof companySchema>;

interface CompanyFormDialogProps {
  workspaceId: string;
  company?: Company;
  trigger?: React.ReactNode;
  onSaved?: () => void;
}

export function CompanyFormDialog({
  workspaceId,
  company,
  trigger,
  onSaved,
}: CompanyFormDialogProps) {
  const [open, setOpen] = useState(false);
  const [tagsInput, setTagsInput] = useState(company?.tags?.join(", ") || "");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(companySchema),
    defaultValues: {
      name: company?.name || "",
      industry: company?.industry || "",
      website: company?.website || "",
      city: company?.city || "",
      country: company?.country || "India",
      company_size: company?.company_size || "",
      source: company?.source || "",
      tags: company?.tags || [],
      notes: company?.notes || "",
    },
  });

  const onSubmit = async (values: FormValues) => {
    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = { ...values, tags };
    const res = company
      ? await updateCompanyAction(workspaceId, company.id, payload)
      : await createCompanyAction(workspaceId, payload);

    if (!res.success) {
      toast.error(res.error || "Could not save company");
      return;
    }

    toast.success(company ? "Company updated" : "Company added to directory");
    if (!company) {
      reset();
      setTagsInput("");
    }
    setOpen(false);
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="navy" size="sm">
            <Plus className="h-4 w-4" />
            Add Company
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{company ? "Edit Company" : "Add Company"}</DialogTitle>
          <DialogDescription>
            Companies are shared across event editions in your organization to preserve sponsorship
            history without duplicates.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="co-name">Company Name *</Label>
              <Input id="co-name" placeholder="PayGrid Technologies" {...register("name")} />
              {errors.name && <p className="text-xs text-rose-600">{errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="co-industry">Industry</Label>
              <Input id="co-industry" placeholder="FinTech, EdTech, SaaS..." {...register("industry")} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="co-website">Website</Label>
              <Input id="co-website" placeholder="https://company.com" {...register("website")} />
              {errors.website && <p className="text-xs text-rose-600">{errors.website.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="co-size">Company Size</Label>
              <select
                id="co-size"
                {...register("company_size")}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Select size</option>
                <option value="1-10">1–10</option>
                <option value="11-50">11–50</option>
                <option value="51-200">51–200</option>
                <option value="201-500">201–500</option>
                <option value="501-1000">501–1000</option>
                <option value="1000+">1000+</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="co-city">City</Label>
              <Input id="co-city" placeholder="Bengaluru" {...register("city")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="co-country">Country</Label>
              <Input id="co-country" placeholder="India" {...register("country")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="co-source">Source</Label>
              <Input id="co-source" placeholder="Alumni Referral" {...register("source")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="co-tags">Tags (comma-separated)</Label>
            <Input
              id="co-tags"
              placeholder="High Budget, Hackathon, Returning"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="co-notes">Notes & Sponsor Preferences</Label>
            <Textarea
              id="co-notes"
              rows={3}
              placeholder="Key context, previous preferences, ideal sponsorship tier..."
              {...register("notes")}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="navy" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {company ? "Save Changes" : "Add Company"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
