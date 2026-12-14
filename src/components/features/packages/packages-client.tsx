"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  CheckCircle2,
  EyeOff,
  Layers,
  ListChecks,
  Lock,
  Package as PackageIcon,
  Pencil,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/layout/workspace-provider";
import { canManagePackages, ROLE_LABELS } from "@/lib/auth/permissions";
import {
  calculatePackageSummary,
  formatPackagePriceSummary,
  getTierLabel,
  sortPackagesByOrder,
} from "@/lib/domain/packages";
import {
  deletePackageAction,
  reorderPackageAction,
  togglePackageActiveAction,
} from "@/actions/packages";
import { formatCurrency } from "@/lib/utils";
import type { PackageWithDeliverables } from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PackageFormDialog } from "@/components/features/packages/package-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type VisibilityFilter = "all" | "active" | "hidden";

export function PackagesClient({
  packages,
}: {
  packages: PackageWithDeliverables[];
}) {
  const { workspace, role } = useWorkspace();
  const router = useRouter();

  const canManage = canManagePackages(role);

  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>("all");
  const [search, setSearch] = useState("");
  const [busyPackageId, setBusyPackageId] = useState<string | null>(null);
  const [editingPackage, setEditingPackage] =
    useState<PackageWithDeliverables | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<PackageWithDeliverables | null>(null);
  const [deleting, setDeleting] = useState(false);

  const orderedPackages = useMemo(
    () => sortPackagesByOrder(packages),
    [packages]
  );

  const summary = useMemo(
    () => calculatePackageSummary(orderedPackages),
    [orderedPackages]
  );

  const isFiltered =
    visibilityFilter !== "all" || search.trim().length > 0;

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orderedPackages.filter((pkg) => {
      if (visibilityFilter === "active" && !pkg.is_active) return false;
      if (visibilityFilter === "hidden" && pkg.is_active) return false;
      if (!q) return true;
      return (
        pkg.name.toLowerCase().includes(q) ||
        pkg.tier.toLowerCase().includes(q) ||
        getTierLabel(pkg.tier).toLowerCase().includes(q) ||
        (pkg.description || "").toLowerCase().includes(q) ||
        pkg.deliverables.some(
          (d) =>
            d.title.toLowerCase().includes(q) ||
            d.category.toLowerCase().includes(q)
        )
      );
    });
  }, [orderedPackages, visibilityFilter, search]);

  const handleToggleActive = async (
    pkg: PackageWithDeliverables,
    nextActive: boolean
  ) => {
    if (!canManage || busyPackageId) return;
    setBusyPackageId(pkg.id);
    const res = await togglePackageActiveAction(workspace.id, pkg.id, nextActive);
    setBusyPackageId(null);

    if (!res.success) {
      toast.error(res.error || "Could not update package visibility");
      return;
    }

    toast.success(
      nextActive
        ? `"${pkg.name}" is now active`
        : `"${pkg.name}" hidden from active tiers`
    );
    router.refresh();
  };

  const handleReorder = async (
    pkg: PackageWithDeliverables,
    direction: "up" | "down"
  ) => {
    if (!canManage || busyPackageId || isFiltered) return;
    setBusyPackageId(pkg.id);
    const res = await reorderPackageAction(workspace.id, pkg.id, direction);
    setBusyPackageId(null);

    if (!res.success) {
      toast.error(res.error || "Could not reorder packages");
      return;
    }

    toast.success(
      `Moved "${pkg.name}" ${direction === "up" ? "up" : "down"}`
    );
    router.refresh();
  };

  const handleDelete = async () => {
    if (!deleteTarget || !canManage) return;
    setDeleting(true);
    const res = await deletePackageAction(workspace.id, deleteTarget.id);
    setDeleting(false);

    if (!res.success) {
      toast.error(res.error || "Could not delete package");
      return;
    }

    const unlinked = res.data?.unlinkedDealsCount || 0;
    toast.success(
      unlinked > 0
        ? `Deleted "${deleteTarget.name}" (${unlinked} linked deal${unlinked === 1 ? "" : "s"} preserved)`
        : `Deleted "${deleteTarget.name}"`
    );
    setDeleteTarget(null);
    router.refresh();
  };

  return (
    <div>
      <PageHeader
        title="Sponsorship Packages"
        description="Build and organize sponsorship tiers, pricing, visibility, and default deliverable templates for this event edition."
        breadcrumbs={[
          {
            label: workspace.name,
            href: `/workspaces/${workspace.id}/overview`,
          },
          { label: "Packages" },
        ]}
        actions={
          canManage ? (
            <PackageFormDialog
              workspaceId={workspace.id}
              currency={workspace.currency}
            />
          ) : (
            <Badge variant="secondary" className="gap-1.5 py-1 px-2.5">
              <Lock className="h-3 w-3 text-slate-500" />
              Read-only ({ROLE_LABELS[role]})
            </Badge>
          )
        }
      />

      {/* Summary KPI Strip */}
      <section
        aria-label="Package Summary"
        className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Total Tiers</p>
            <Layers className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.totalTiers}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {summary.hiddenTiers > 0
              ? `${summary.hiddenTiers} hidden tier${summary.hiddenTiers === 1 ? "" : "s"}`
              : "All tiers currently active"}
          </p>
        </Card>

        <Card className="p-4 border-emerald-200/80">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-emerald-700">Active Tiers</p>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-emerald-800 tabular-nums">
            {summary.activeTiers}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500">
            {formatPackagePriceSummary(summary, workspace.currency)}
          </p>
        </Card>

        <Card className="p-4 border-blue-200/80">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-blue-700">
              Deliverable Templates
            </p>
            <ListChecks className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-blue-800 tabular-nums">
            {summary.totalDeliverableTemplates}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {summary.totalDeliverableUnits} total deliverable unit
            {summary.totalDeliverableUnits === 1 ? "" : "s"} configured
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Linked Deals</p>
            <Briefcase className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.linkedDealsCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            <Link
              href={`/workspaces/${workspace.id}/pipeline`}
              className="text-blue-600 hover:underline"
            >
              View deals in pipeline
            </Link>
          </p>
        </Card>
      </section>

      {/* Filter & Search Bar */}
      {orderedPackages.length > 0 && (
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search tiers or deliverable templates..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "all", label: `All (${summary.totalTiers})` },
                { key: "active", label: `Active (${summary.activeTiers})` },
                { key: "hidden", label: `Hidden (${summary.hiddenTiers})` },
              ] as const
            ).map((tab) => (
              <Button
                key={tab.key}
                type="button"
                variant={visibilityFilter === tab.key ? "navy" : "outline"}
                size="sm"
                onClick={() => setVisibilityFilter(tab.key)}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Package Cards Grid */}
      {filteredPackages.length === 0 ? (
        <EmptyState
          icon={PackageIcon}
          title={
            orderedPackages.length === 0
              ? "No sponsorship packages configured"
              : "No matching packages"
          }
          description={
            orderedPackages.length === 0
              ? canManage
                ? "Create your first sponsorship tier and attach standard deliverables so deals can snapshot them automatically."
                : "Sponsorship tiers configured by workspace owners or leads will appear here."
              : "Try clearing your search query or switching the visibility filter."
          }
          action={
            orderedPackages.length === 0 && canManage ? (
              <PackageFormDialog
                workspaceId={workspace.id}
                currency={workspace.currency}
              />
            ) : orderedPackages.length > 0 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setVisibilityFilter("all");
                }}
              >
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPackages.map((pkg, idx) => {
            const isBusy = busyPackageId === pkg.id;
            const isFirst = idx === 0;
            const isLast = idx === filteredPackages.length - 1;

            return (
              <Card
                key={pkg.id}
                className={`flex flex-col transition-opacity ${
                  !pkg.is_active
                    ? "border-dashed border-slate-300 bg-slate-50/70"
                    : ""
                }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                          #{idx + 1}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {getTierLabel(pkg.tier)}
                        </Badge>
                        {pkg.dealsCount > 0 && (
                          <Badge
                            variant="default"
                            className="text-[10px] tabular-nums"
                          >
                            {pkg.dealsCount} deal{pkg.dealsCount === 1 ? "" : "s"}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="truncate text-base">
                        {pkg.name}
                      </CardTitle>
                    </div>

                    {canManage ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[11px] font-medium text-slate-500">
                          {pkg.is_active ? "Active" : "Hidden"}
                        </span>
                        <Switch
                          checked={pkg.is_active}
                          disabled={isBusy}
                          onCheckedChange={(checked) =>
                            handleToggleActive(pkg, checked)
                          }
                          aria-label={`Toggle ${pkg.name} active status`}
                        />
                      </div>
                    ) : (
                      <Badge
                        variant={pkg.is_active ? "success" : "secondary"}
                        className="shrink-0"
                      >
                        {pkg.is_active ? (
                          "Active"
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <EyeOff className="h-3 w-3" />
                            Hidden
                          </span>
                        )}
                      </Badge>
                    )}
                  </div>

                  <CardDescription className="pt-1 line-clamp-2">
                    {pkg.description || "Custom sponsorship tier"}
                  </CardDescription>

                  <p className="pt-2 text-2xl font-semibold text-slate-900 tabular-nums">
                    {Number(pkg.price) > 0
                      ? formatCurrency(pkg.price, workspace.currency)
                      : "In-Kind / Custom"}
                  </p>
                </CardHeader>

                <CardContent className="flex-1 space-y-3 text-xs text-slate-600">
                  {pkg.custom_benefits && pkg.custom_benefits.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        <Sparkles className="h-3 w-3" />
                        Highlights
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {pkg.custom_benefits.map((benefit, bIdx) => (
                          <Badge
                            key={`${pkg.id}-benefit-${bIdx}`}
                            variant="secondary"
                            className="text-[11px] font-normal"
                          >
                            {benefit}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Deliverable Templates
                      </p>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {pkg.deliverables.length} item
                        {pkg.deliverables.length === 1 ? "" : "s"}
                      </span>
                    </div>

                    {pkg.deliverables.length > 0 ? (
                      <ul className="space-y-2 rounded-md border border-slate-100 bg-slate-50/70 p-2.5">
                        {pkg.deliverables.map((d) => (
                          <li
                            key={d.id}
                            className="flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-slate-800 leading-snug">
                                {d.title}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                                <span>{d.category}</span>
                                {d.description && (
                                  <>
                                    <span>·</span>
                                    <span className="truncate max-w-[180px]">
                                      {d.description}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                            <Badge
                              variant="outline"
                              className="shrink-0 text-[10px] tabular-nums"
                            >
                              x{d.quantity}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="rounded-md border border-dashed border-slate-200 px-3 py-3 text-center text-slate-400">
                        No deliverable templates attached yet.
                      </p>
                    )}
                  </div>
                </CardContent>

                {canManage && (
                  <CardFooter className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        disabled={isFirst || isBusy || isFiltered}
                        title={
                          isFiltered
                            ? "Clear search and filters to reorder tiers"
                            : "Move tier up"
                        }
                        aria-label={`Move ${pkg.name} up`}
                        onClick={() => handleReorder(pkg, "up")}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        disabled={isLast || isBusy || isFiltered}
                        title={
                          isFiltered
                            ? "Clear search and filters to reorder tiers"
                            : "Move tier down"
                        }
                        aria-label={`Move ${pkg.name} down`}
                        onClick={() => handleReorder(pkg, "down")}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-xs"
                        disabled={isBusy}
                        onClick={() => setEditingPackage(pkg)}
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        disabled={isBusy}
                        aria-label={`Delete ${pkg.name}`}
                        onClick={() => setDeleteTarget(pkg)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardFooter>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Controlled Edit Dialog */}
      {canManage && editingPackage && (
        <PackageFormDialog
          workspaceId={workspace.id}
          currency={workspace.currency}
          pkg={editingPackage}
          open={Boolean(editingPackage)}
          onOpenChange={(open) => {
            if (!open) setEditingPackage(null);
          }}
        />
      )}

      {/* Safe Delete Confirmation Dialog */}
      {canManage && (
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
          title={`Delete "${deleteTarget?.name || "Package"}"?`}
          description={
            deleteTarget && deleteTarget.dealsCount > 0
              ? `This package is currently linked to ${deleteTarget.dealsCount} sponsorship deal${deleteTarget.dealsCount === 1 ? "" : "s"}. Deleting it will preserve their package name and existing deliverable snapshots while unlinking them from this tier template. Consider hiding the package instead if you want to keep it for reporting.`
              : "This permanently removes the sponsorship tier and its deliverable templates. Existing deals that already snapshotted deliverables will not be altered."
          }
          confirmLabel="Delete Package"
          onConfirm={handleDelete}
          loading={deleting}
        />
      )}
    </div>
  );
}
