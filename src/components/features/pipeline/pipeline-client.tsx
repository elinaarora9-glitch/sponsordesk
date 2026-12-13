"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertCircle,
  CalendarClock,
  Download,
  GripVertical,
  Kanban,
  Search,
  Table as TableIcon,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/layout/workspace-provider";
import { canCreateRecords, canEditDeal } from "@/lib/auth/permissions";
import { updateDealStageAction } from "@/actions/deals";
import { cn, formatCurrency, formatDate, isDueToday, isOverdueDate } from "@/lib/utils";
import {
  SALES_STAGES,
  type Company,
  type Contact,
  type Deal,
  type Member,
  type Package,
  type SalesStage,
} from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import {
  PaymentStatusBadge,
  PriorityBadge,
  StageBadge,
} from "@/components/shared/status-badge";
import { DealFormDialog } from "@/components/features/pipeline/deal-form-dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function DealCardContent({
  deal,
  workspaceId,
  currency,
  canDrag,
}: {
  deal: Deal;
  workspaceId: string;
  currency: string;
  canDrag: boolean;
}) {
  const overdue = deal.sales_stage !== "lost" && isOverdueDate(deal.next_followup_date);
  const dueToday = deal.sales_stage !== "lost" && isDueToday(deal.next_followup_date);
  const displayValue =
    Number(deal.amount_confirmed) || Number(deal.amount_negotiated) || Number(deal.amount_quoted);

  return (
    <div
      className={cn(
        "rounded-md border bg-white p-3 shadow-sm transition-shadow hover:shadow",
        overdue ? "border-rose-300 ring-1 ring-rose-100" : "border-slate-200"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/workspaces/${workspaceId}/deals/${deal.id}`}
          className="text-sm font-semibold text-slate-900 hover:text-blue-600 line-clamp-1"
          onClick={(e) => e.stopPropagation()}
        >
          {deal.company?.name || "Unknown Company"}
        </Link>
        {canDrag && <GripVertical className="h-4 w-4 shrink-0 text-slate-300" />}
      </div>

      {deal.primary_contact?.name && (
        <p className="mt-0.5 truncate text-xs text-slate-500">{deal.primary_contact.name}</p>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-900 tabular-nums">
          {formatCurrency(displayValue, currency)}
        </span>
        <PriorityBadge priority={deal.priority} />
      </div>

      <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1 truncate max-w-[110px]">
          <User className="h-3 w-3 shrink-0 text-slate-400" />
          <span className="truncate">
            {deal.owner?.profile?.full_name || deal.owner?.profile?.email || "Unassigned"}
          </span>
        </span>
        {deal.next_followup_date ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 font-medium tabular-nums",
              overdue
                ? "text-rose-600"
                : dueToday
                ? "text-amber-700"
                : "text-slate-500"
            )}
          >
            {overdue ? (
              <AlertCircle className="h-3 w-3 shrink-0" />
            ) : (
              <CalendarClock className="h-3 w-3 shrink-0" />
            )}
            {formatDate(deal.next_followup_date, "dd MMM")}
          </span>
        ) : (
          <span className="text-slate-400">No follow-up</span>
        )}
      </div>
    </div>
  );
}

function DraggableDealCard({
  deal,
  workspaceId,
  currency,
  canDrag,
}: {
  deal: Deal;
  workspaceId: string;
  currency: string;
  canDrag: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: deal.id,
    disabled: !canDrag,
    data: { deal },
  });

  const style = {
    transform: CSS.Translate.toString(transform),
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(canDrag ? { ...listeners, ...attributes } : {})}
      className={cn(canDrag ? "cursor-grab active:cursor-grabbing" : "cursor-default", isDragging && "opacity-35")}
    >
      <DealCardContent
        deal={deal}
        workspaceId={workspaceId}
        currency={currency}
        canDrag={canDrag}
      />
    </div>
  );
}

function StageColumn({
  stage,
  deals,
  workspaceId,
  currency,
  role,
  currentMemberId,
}: {
  stage: (typeof SALES_STAGES)[number];
  deals: Deal[];
  workspaceId: string;
  currency: string;
  role: "owner" | "lead" | "member" | "viewer";
  currentMemberId: string;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: stage.value,
  });

  const columnTotal = deals.reduce(
    (sum, d) =>
      sum + (Number(d.amount_confirmed) || Number(d.amount_negotiated) || Number(d.amount_quoted)),
    0
  );

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex w-72 shrink-0 flex-col rounded-lg border border-slate-200/90 bg-slate-100/70 transition-colors",
        isOver && "border-blue-400 bg-blue-50/50"
      )}
    >
      <div className="flex items-center justify-between border-b border-slate-200/80 px-3 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className={cn("h-2 w-2 rounded-full shrink-0", stage.dotColor)} />
          <h3 className="truncate text-xs font-semibold text-slate-800">{stage.label}</h3>
          <Badge variant="secondary" className="h-5 px-1.5 text-[11px] tabular-nums">
            {deals.length}
          </Badge>
        </div>
        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
          {formatCurrency(columnTotal, currency)}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-2.5 min-h-[260px]">
        {deals.map((deal) => (
          <DraggableDealCard
            key={deal.id}
            deal={deal}
            workspaceId={workspaceId}
            currency={currency}
            canDrag={canEditDeal(role, currentMemberId, deal.owner_member_id)}
          />
        ))}
        {deals.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-slate-300/80 p-4 text-center text-xs text-slate-400">
            Drop deal here
          </div>
        )}
      </div>
    </div>
  );
}

export function PipelineClient({
  initialDeals,
  companies,
  contacts,
  members,
  packages,
}: {
  initialDeals: Deal[];
  companies: Pick<Company, "id" | "name" | "industry">[];
  contacts: Pick<Contact, "id" | "company_id" | "name" | "designation">[];
  members: Member[];
  packages: Pick<Package, "id" | "name" | "price">[];
}) {
  const { workspace, role, member } = useWorkspace();
  const [deals, setDeals] = useState<Deal[]>(initialDeals);
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [search, setSearch] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("all");
  const [industryFilter, setIndustryFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [valueFilter, setValueFilter] = useState("all");
  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const industries = useMemo(() => {
    const set = new Set<string>();
    companies.forEach((c) => {
      if (c.industry) set.add(c.industry);
    });
    return Array.from(set).sort();
  }, [companies]);

  const filteredDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deals.filter((d) => {
      if (ownerFilter !== "all" && d.owner_member_id !== ownerFilter) return false;
      if (industryFilter !== "all" && d.company?.industry !== industryFilter) return false;
      if (stageFilter !== "all" && d.sales_stage !== stageFilter) return false;

      const val =
        Number(d.amount_confirmed) || Number(d.amount_negotiated) || Number(d.amount_quoted);
      if (valueFilter === "under_100k" && val >= 100000) return false;
      if (valueFilter === "100k_300k" && (val < 100000 || val > 300000)) return false;
      if (valueFilter === "over_300k" && val <= 300000) return false;

      if (!q) return true;
      return (
        (d.company?.name || "").toLowerCase().includes(q) ||
        (d.primary_contact?.name || "").toLowerCase().includes(q) ||
        (d.package?.name || "").toLowerCase().includes(q)
      );
    });
  }, [deals, search, ownerFilter, industryFilter, stageFilter, valueFilter]);

  const activeDeal = activeDragId ? deals.find((d) => d.id === activeDragId) || null : null;

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveDragId(null);
    const { active, over } = event;
    if (!over) return;

    const dealId = String(active.id);
    const targetStage = String(over.id) as SalesStage;
    const currentDeal = deals.find((d) => d.id === dealId);
    if (!currentDeal || currentDeal.sales_stage === targetStage) return;

    if (!canEditDeal(role, member.id, currentDeal.owner_member_id)) {
      toast.error("You can only move deals assigned to you");
      return;
    }

    const previousDeals = deals;
    setDeals((prev) =>
      prev.map((d) => (d.id === dealId ? { ...d, sales_stage: targetStage } : d))
    );

    const res = await updateDealStageAction(workspace.id, dealId, targetStage);
    if (!res.success) {
      setDeals(previousDeals);
      toast.error(res.error || "Could not move deal");
      return;
    }

    const stageLabel = SALES_STAGES.find((s) => s.value === targetStage)?.label || targetStage;
    toast.success(`Moved ${currentDeal.company?.name || "deal"} to ${stageLabel}`);
  };

  const canWrite = canCreateRecords(role);

  return (
    <div>
      <PageHeader
        title="Sponsorship Pipeline"
        description="Drag deals across stages to automatically log pipeline updates without losing payment or deliverable records."
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspace.id}/overview` },
          { label: "Sponsorship Pipeline" },
        ]}
        actions={
          <>
            <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("kanban")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
                  viewMode === "kanban"
                    ? "bg-[#0F172A] text-white"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Kanban className="h-3.5 w-3.5" />
                Kanban
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
                  viewMode === "table"
                    ? "bg-[#0F172A] text-white"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <TableIcon className="h-3.5 w-3.5" />
                Table
              </button>
            </div>
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/workspaces/${workspace.id}/export/deals`} download>
                <Download className="h-4 w-4" />
                Export CSV
              </a>
            </Button>
            {canWrite && companies.length > 0 && (
              <DealFormDialog
                workspaceId={workspace.id}
                companies={companies}
                contacts={contacts}
                members={members}
                packages={packages}
              />
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <div className="mb-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search company or contact..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          value={ownerFilter}
          onChange={(e) => setOwnerFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-white px-3 text-xs shadow-sm"
        >
          <option value="all">All Team Members</option>
          {members
            .filter((m) => m.role !== "viewer")
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.profile?.full_name || m.profile?.email}
              </option>
            ))}
        </select>
        <select
          value={industryFilter}
          onChange={(e) => setIndustryFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-white px-3 text-xs shadow-sm"
        >
          <option value="all">All Industries</option>
          {industries.map((ind) => (
            <option key={ind} value={ind}>
              {ind}
            </option>
          ))}
        </select>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-white px-3 text-xs shadow-sm"
        >
          <option value="all">All Stages</option>
          {SALES_STAGES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          value={valueFilter}
          onChange={(e) => setValueFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-white px-3 text-xs shadow-sm"
        >
          <option value="all">Any Deal Value</option>
          <option value="under_100k">Under 1,00,000</option>
          <option value="100k_300k">1,00,000 – 3,00,000</option>
          <option value="over_300k">Over 3,00,000</option>
        </select>
      </div>

      {deals.length === 0 ? (
        <EmptyState
          icon={Kanban}
          title="No deals in your sponsorship pipeline"
          description={
            companies.length === 0
              ? "Add companies first, then create sponsorship deals to track outreach through to closing."
              : "Create your first sponsorship deal to start tracking negotiations and targets."
          }
          action={
            canWrite && companies.length > 0 ? (
              <DealFormDialog
                workspaceId={workspace.id}
                companies={companies}
                contacts={contacts}
                members={members}
                packages={packages}
              />
            ) : companies.length === 0 ? (
              <Button variant="navy" size="sm" asChild>
                <Link href={`/workspaces/${workspace.id}/companies`}>Add Companies First</Link>
              </Button>
            ) : undefined
          }
        />
      ) : viewMode === "kanban" ? (
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <div className="flex gap-3.5 overflow-x-auto pb-4">
            {SALES_STAGES.filter((s) => stageFilter === "all" || s.value === stageFilter).map(
              (stage) => (
                <StageColumn
                  key={stage.value}
                  stage={stage}
                  deals={filteredDeals.filter((d) => d.sales_stage === stage.value)}
                  workspaceId={workspace.id}
                  currency={workspace.currency}
                  role={role}
                  currentMemberId={member.id}
                />
              )
            )}
          </div>
          <DragOverlay>
            {activeDeal ? (
              <div className="w-72 rotate-1 opacity-95">
                <DealCardContent
                  deal={activeDeal}
                  workspaceId={workspace.id}
                  currency={workspace.currency}
                  canDrag={true}
                />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Company</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead className="text-right">Quoted</TableHead>
                <TableHead className="text-right">Confirmed</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Next Follow-Up</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredDeals.map((deal) => {
                const overdue =
                  deal.sales_stage !== "lost" && isOverdueDate(deal.next_followup_date);
                return (
                  <TableRow key={deal.id}>
                    <TableCell>
                      <Link
                        href={`/workspaces/${workspace.id}/deals/${deal.id}`}
                        className="font-medium text-slate-900 hover:text-blue-600"
                      >
                        {deal.company?.name || "Unknown"}
                      </Link>
                      {deal.package?.name && (
                        <p className="text-xs text-slate-500">{deal.package.name}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {deal.primary_contact?.name || "—"}
                    </TableCell>
                    <TableCell>
                      <StageBadge stage={deal.sales_stage} />
                    </TableCell>
                    <TableCell className="text-xs text-slate-700">
                      {deal.owner?.profile?.full_name || "Unassigned"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-slate-700">
                      {formatCurrency(deal.amount_quoted, workspace.currency)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-semibold text-slate-900">
                      {formatCurrency(deal.amount_confirmed, workspace.currency)}
                    </TableCell>
                    <TableCell>
                      <PaymentStatusBadge status={deal.payment_status} />
                    </TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          "text-xs tabular-nums",
                          overdue ? "font-semibold text-rose-600" : "text-slate-600"
                        )}
                      >
                        {formatDate(deal.next_followup_date)}
                        {overdue ? " (Overdue)" : ""}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
