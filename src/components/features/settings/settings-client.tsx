"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Download, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/layout/workspace-provider";
import { canManageWorkspace } from "@/lib/auth/permissions";
import { workspaceSchema } from "@/lib/validations/schemas";
import { updateWorkspaceAction } from "@/actions/workspaces";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type FormValues = z.infer<typeof workspaceSchema>;

export function SettingsClient() {
  const { workspace, role } = useWorkspace();
  const isOwner = canManageWorkspace(role);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(workspaceSchema),
    defaultValues: {
      name: workspace.name,
      event_name: workspace.event_name,
      edition: workspace.edition,
      event_date: workspace.event_date || "",
      event_end_date: workspace.event_end_date || "",
      sponsorship_target_amount: Number(workspace.sponsorship_target_amount) || 0,
      currency: workspace.currency,
      description: workspace.description || "",
    },
  });

  const onSubmit = async (values: FormValues) => {
    const res = await updateWorkspaceAction(workspace.id, values);
    if (!res.success) {
      toast.error(res.error || "Could not update workspace settings");
      return;
    }
    toast.success("Workspace settings saved");
  };

  return (
    <div>
      <PageHeader
        title="Workspace Settings"
        description="Configure event edition metadata, financial targets, and export workspace datasets."
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspace.id}/overview` },
          { label: "Settings" },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Event Edition Details</CardTitle>
            <CardDescription>
              {isOwner
                ? "Changes apply to this edition only."
                : "Only Workspace Owners can modify event configuration."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="set-name">Workspace Name</Label>
                  <Input id="set-name" disabled={!isOwner} {...register("name")} />
                  {errors.name && <p className="text-xs text-rose-600">{errors.name.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-event">Event Name</Label>
                  <Input id="set-event" disabled={!isOwner} {...register("event_name")} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="set-edition">Edition</Label>
                  <Input id="set-edition" disabled={!isOwner} {...register("edition")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-target">Sponsorship Target</Label>
                  <Input
                    id="set-target"
                    type="number"
                    min={0}
                    disabled={!isOwner}
                    {...register("sponsorship_target_amount")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-curr">Currency</Label>
                  <select
                    id="set-curr"
                    disabled={!isOwner}
                    {...register("currency")}
                    className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm disabled:bg-slate-50"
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
                  <Label htmlFor="set-start">Event Start Date</Label>
                  <Input id="set-start" type="date" disabled={!isOwner} {...register("event_date")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-end">Event End Date</Label>
                  <Input id="set-end" type="date" disabled={!isOwner} {...register("event_end_date")} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-desc">Description</Label>
                <Textarea id="set-desc" rows={3} disabled={!isOwner} {...register("description")} />
              </div>

              {isOwner && (
                <div className="flex justify-end">
                  <Button type="submit" variant="navy" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Save Settings
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>CSV Data Exports</CardTitle>
            <CardDescription>
              Download clean, live workspace records for faculty reporting or backup.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              { entity: "companies", label: "Export Companies CSV" },
              { entity: "contacts", label: "Export Contacts CSV" },
              { entity: "deals", label: "Export Sponsorship Deals CSV" },
              { entity: "payments", label: "Export Payments Ledger CSV" },
              { entity: "deliverables", label: "Export Deliverables CSV" },
              { entity: "activities", label: "Export Activity History CSV" },
            ].map((item) => (
              <Button
                key={item.entity}
                variant="outline"
                size="sm"
                className="w-full justify-start"
                asChild
              >
                <a href={`/api/workspaces/${workspace.id}/export/${item.entity}`} download>
                  <Download className="h-3.5 w-3.5 text-slate-500" />
                  {item.label}
                </a>
              </Button>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
