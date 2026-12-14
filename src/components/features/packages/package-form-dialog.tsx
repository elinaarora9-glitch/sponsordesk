"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ListChecks, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { packageSchema } from "@/lib/validations/schemas";
import { createPackageAction, updatePackageAction } from "@/actions/packages";
import {
  DELIVERABLE_CATEGORIES,
  PACKAGE_TIERS,
  type PackageWithDeliverables,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type FormValues = z.infer<typeof packageSchema>;

interface PackageFormDialogProps {
  workspaceId: string;
  currency: string;
  pkg?: PackageWithDeliverables;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSaved?: () => void;
}

function buildDefaultValues(pkg?: PackageWithDeliverables): FormValues {
  if (!pkg) {
    return {
      name: "",
      tier: "gold",
      price: 0,
      description: "",
      custom_benefits: [],
      is_active: true,
      deliverables: [],
    };
  }

  return {
    name: pkg.name,
    tier: pkg.tier || "custom",
    price: Number(pkg.price) || 0,
    description: pkg.description || "",
    custom_benefits: pkg.custom_benefits || [],
    is_active: pkg.is_active,
    deliverables: (pkg.deliverables || []).map((d) => ({
      id: d.id,
      title: d.title,
      category: d.category || "Branding",
      quantity: Number(d.quantity) || 1,
      description: d.description || "",
      due_offset_days: d.due_offset_days ?? -7,
    })),
  };
}

export function PackageFormDialog({
  workspaceId,
  currency,
  pkg,
  trigger,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  onSaved,
}: PackageFormDialogProps) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;

  const [benefitsText, setBenefitsText] = useState(
    (pkg?.custom_benefits || []).join("\n")
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(packageSchema),
    defaultValues: buildDefaultValues(pkg),
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "deliverables",
  });

  useEffect(() => {
    if (open) {
      reset(buildDefaultValues(pkg));
      setBenefitsText((pkg?.custom_benefits || []).join("\n"));
    }
  }, [open, pkg, reset]);

  const onSubmit = async (values: FormValues) => {
    const customBenefits = benefitsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    const payload = {
      ...values,
      custom_benefits: customBenefits,
      deliverables: values.deliverables || [],
    };

    const res = pkg
      ? await updatePackageAction(workspaceId, pkg.id, payload)
      : await createPackageAction(workspaceId, payload);

    if (!res.success) {
      toast.error(res.error || "Could not save sponsorship package");
      return;
    }

    toast.success(
      pkg
        ? `Updated "${values.name}" package`
        : `Created "${values.name}" sponsorship package`
    );
    setOpen(false);
    router.refresh();
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger !== undefined ? (
        <DialogTrigger asChild>{trigger}</DialogTrigger>
      ) : controlledOpen === undefined ? (
        <DialogTrigger asChild>
          <Button variant="navy" size="sm">
            <Plus className="h-4 w-4" />
            New Package
          </Button>
        </DialogTrigger>
      ) : null}

      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {pkg ? `Edit Package — ${pkg.name}` : "Create Sponsorship Package"}
          </DialogTitle>
          <DialogDescription>
            Define tier pricing, key highlights, and default deliverable templates.
            Editing templates does not overwrite deliverables already snapshotted onto
            existing deals.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {/* Core Package Metadata */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pkg-name">Package Name *</Label>
              <Input
                id="pkg-name"
                placeholder="e.g., Title Sponsor, Gold Sponsor"
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-rose-600">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pkg-tier">Tier Category *</Label>
              <select
                id="pkg-tier"
                {...register("tier")}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {PACKAGE_TIERS.map((tier) => (
                  <option key={tier.value} value={tier.value}>
                    {tier.label}
                  </option>
                ))}
                {pkg?.tier && !PACKAGE_TIERS.some((t) => t.value === pkg.tier) && (
                  <option value={pkg.tier}>{pkg.tier}</option>
                )}
              </select>
              {errors.tier && (
                <p className="text-xs text-rose-600">{errors.tier.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pkg-price">Standard Price ({currency}) *</Label>
              <Input
                id="pkg-price"
                type="number"
                min={0}
                step="1"
                placeholder="200000"
                {...register("price")}
              />
              <p className="text-[11px] text-slate-500">
                Set to 0 for In-Kind or custom-priced partnership tiers.
              </p>
              {errors.price && (
                <p className="text-xs text-rose-600">{errors.price.message}</p>
              )}
            </div>

            <div className="flex flex-col justify-center rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label htmlFor="pkg-active" className="text-sm font-medium text-slate-900">
                    Active Tier
                  </Label>
                  <p className="text-[11px] text-slate-500">
                    Hidden tiers stay archived without removing past deals.
                  </p>
                </div>
                <Controller
                  control={control}
                  name="is_active"
                  render={({ field }) => (
                    <Switch
                      id="pkg-active"
                      checked={field.value ?? true}
                      onCheckedChange={field.onChange}
                      aria-label="Toggle active status"
                    />
                  )}
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pkg-description">Description</Label>
            <Textarea
              id="pkg-description"
              rows={2}
              placeholder="Summarize headline benefits and positioning for this sponsorship tier..."
              {...register("description")}
            />
            {errors.description && (
              <p className="text-xs text-rose-600">{errors.description.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pkg-benefits">Key Highlights (one per line, optional)</Label>
            <Textarea
              id="pkg-benefits"
              rows={2}
              placeholder={"Main stage keynote (15 min)\nPremium 6x4m exhibition stall\nLogo on all event collaterals"}
              value={benefitsText}
              onChange={(e) => setBenefitsText(e.target.value)}
            />
          </div>

          {/* Dynamic Deliverable Templates */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-slate-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Deliverable Templates
                </h3>
                <Badge variant="secondary" className="text-[11px] tabular-nums">
                  {fields.length}
                </Badge>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  append({
                    title: "",
                    category: "Branding",
                    quantity: 1,
                    description: "",
                    due_offset_days: -7,
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Deliverable
              </Button>
            </div>

            {fields.length === 0 ? (
              <p className="rounded-md border border-dashed border-slate-200 bg-white px-4 py-5 text-center text-xs text-slate-500">
                No deliverable templates attached yet. Click{" "}
                <span className="font-medium text-slate-700">Add Deliverable</span> to
                define standard sponsor assets (banners, reels, booths, passes).
              </p>
            ) : (
              <div className="space-y-3">
                {fields.map((field, index) => {
                  const rowError = errors.deliverables?.[index];
                  const existingCategory = field.category;
                  const categoryOptions =
                    existingCategory &&
                    !DELIVERABLE_CATEGORIES.includes(existingCategory)
                      ? [...DELIVERABLE_CATEGORIES, existingCategory]
                      : DELIVERABLE_CATEGORIES;

                  return (
                    <div
                      key={field.id}
                      className="rounded-md border border-slate-200 bg-white p-3 shadow-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                          Deliverable #{index + 1}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          onClick={() => remove(index)}
                          aria-label={`Remove deliverable ${index + 1}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-12">
                        <div className="sm:col-span-6 space-y-1">
                          <Label
                            htmlFor={`deliv-title-${index}`}
                            className="text-xs text-slate-600"
                          >
                            Title *
                          </Label>
                          <Input
                            id={`deliv-title-${index}`}
                            placeholder="e.g., Logo on main festival poster"
                            className="h-8 text-xs"
                            {...register(`deliverables.${index}.title`)}
                          />
                          {rowError?.title && (
                            <p className="text-[11px] text-rose-600">
                              {rowError.title.message}
                            </p>
                          )}
                        </div>

                        <div className="sm:col-span-4 space-y-1">
                          <Label
                            htmlFor={`deliv-category-${index}`}
                            className="text-xs text-slate-600"
                          >
                            Category *
                          </Label>
                          <select
                            id={`deliv-category-${index}`}
                            {...register(`deliverables.${index}.category`)}
                            className="flex h-8 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {categoryOptions.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                          {rowError?.category && (
                            <p className="text-[11px] text-rose-600">
                              {rowError.category.message}
                            </p>
                          )}
                        </div>

                        <div className="sm:col-span-2 space-y-1">
                          <Label
                            htmlFor={`deliv-qty-${index}`}
                            className="text-xs text-slate-600"
                          >
                            Qty *
                          </Label>
                          <Input
                            id={`deliv-qty-${index}`}
                            type="number"
                            min={1}
                            step="1"
                            className="h-8 text-xs tabular-nums"
                            {...register(`deliverables.${index}.quantity`)}
                          />
                          {rowError?.quantity && (
                            <p className="text-[11px] text-rose-600">
                              {rowError.quantity.message}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-12">
                        <div className="sm:col-span-9 space-y-1">
                          <Label
                            htmlFor={`deliv-desc-${index}`}
                            className="text-xs text-slate-600"
                          >
                            Specification / Notes
                          </Label>
                          <Input
                            id={`deliv-desc-${index}`}
                            placeholder="Optional placement specs, size, format, or turnaround notes"
                            className="h-8 text-xs"
                            {...register(`deliverables.${index}.description`)}
                          />
                        </div>
                        <div className="sm:col-span-3 space-y-1">
                          <Label
                            htmlFor={`deliv-offset-${index}`}
                            className="text-xs text-slate-600"
                            title="Days relative to event date (e.g. -14 means 14 days before event)"
                          >
                            Due Offset (days)
                          </Label>
                          <Input
                            id={`deliv-offset-${index}`}
                            type="number"
                            min={-365}
                            max={365}
                            step="1"
                            className="h-8 text-xs tabular-nums"
                            {...register(`deliverables.${index}.due_offset_days`)}
                          />
                          {rowError?.due_offset_days && (
                            <p className="text-[11px] text-rose-600">
                              {rowError.due_offset_days.message}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="navy" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {pkg ? "Save Changes" : "Create Package"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
