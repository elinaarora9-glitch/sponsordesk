"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { workspaceSchema } from "@/lib/validations/schemas";
import { createWorkspaceAction } from "@/actions/workspaces";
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

type FormValues = z.infer<typeof workspaceSchema>;

export function CreateWorkspaceDialog({ triggerLabel = "New Event Workspace" }: { triggerLabel?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(workspaceSchema),
    defaultValues: {
      edition: String(new Date().getFullYear()),
      currency: "INR",
      sponsorship_target_amount: 1000000,
    },
  });

  const onSubmit = async (values: FormValues) => {
    const res = await createWorkspaceAction(values);
    if (!res.success || !res.data) {
      toast.error(res.error || "Could not create workspace");
      return;
    }
    toast.success("Workspace created with starter packages & email templates");
    reset();
    setOpen(false);
    router.push(`/workspaces/${res.data.workspaceId}/overview`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="navy">
          <Plus className="h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Create Event Workspace</DialogTitle>
          <DialogDescription>
            Each workspace represents one event edition (e.g., TechFest 2026) with its own pipeline,
            packages, targets, and team permissions.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ws-name">Workspace Name *</Label>
              <Input id="ws-name" placeholder="TechFest 2026" {...register("name")} />
              {errors.name && <p className="text-xs text-rose-600">{errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ws-event">Event / Festival Name *</Label>
              <Input id="ws-event" placeholder="TechFest" {...register("event_name")} />
              {errors.event_name && (
                <p className="text-xs text-rose-600">{errors.event_name.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ws-edition">Edition *</Label>
              <Input id="ws-edition" placeholder="2026" {...register("edition")} />
              {errors.edition && <p className="text-xs text-rose-600">{errors.edition.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ws-target">Sponsorship Target</Label>
              <Input
                id="ws-target"
                type="number"
                min={0}
                step={1000}
                {...register("sponsorship_target_amount")}
              />
              {errors.sponsorship_target_amount && (
                <p className="text-xs text-rose-600">{errors.sponsorship_target_amount.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ws-currency">Currency</Label>
              <select
                id="ws-currency"
                {...register("currency")}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ws-start">Event Start Date</Label>
              <Input id="ws-start" type="date" {...register("event_date")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ws-end">Event End Date</Label>
              <Input id="ws-end" type="date" {...register("event_end_date")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-desc">Description</Label>
            <Textarea
              id="ws-desc"
              rows={3}
              placeholder="Brief overview of expected footfall, audience, and event focus..."
              {...register("description")}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="navy" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Workspace
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
