"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addDays, format } from "date-fns";
import {
  CalendarClock,
  CheckCircle2,
  Loader2,
  Mail,
  MessageSquarePlus,
  Pencil,
  Phone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/layout/workspace-provider";
import { canCreateRecords, canDeleteRecords, canEditDeal } from "@/lib/auth/permissions";
import { deleteDealAction, updateDealStageAction } from "@/actions/deals";
import { logActivityAction } from "@/actions/activities";
import { formatCurrency, formatDate, formatDateTime, isOverdueDate } from "@/lib/utils";
import {
  SALES_STAGES,
  type Activity,
  type ActivityType,
  type Company,
  type Contact,
  type Deal,
  type DealDeliverable,
  type Member,
  type Package,
  type Payment,
  type SalesStage,
} from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  DeliverableStatusBadge,
  PaymentStatusBadge,
  PriorityBadge,
  StageBadge,
} from "@/components/shared/status-badge";
import { DealFormDialog } from "@/components/features/pipeline/deal-form-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function DealDetailClient({
  deal,
  activities,
  payments,
  deliverables,
  companies,
  contacts,
  members,
  packages,
}: {
  deal: Deal;
  activities: Activity[];
  payments: Payment[];
  deliverables: DealDeliverable[];
  companies: Pick<Company, "id" | "name">[];
  contacts: Pick<Contact, "id" | "company_id" | "name" | "designation">[];
  members: Member[];
  packages: Pick<Package, "id" | "name" | "price">[];
}) {
  const { workspace, role, member } = useWorkspace();
  const router = useRouter();
  const [stageUpdating, setStageUpdating] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Activity logger state
  const [actType, setActType] = useState<ActivityType>("call");
  const [actSummary, setActSummary] = useState("");
  const [actNextFollowup, setActNextFollowup] = useState("");
  const [actResponded, setActResponded] = useState<string>("unknown");
  const [loggingAct, setLoggingAct] = useState(false);

  const canEdit = canEditDeal(role, member.id, deal.owner_member_id);
  const canLog = canCreateRecords(role);
  const canDelete = canDeleteRecords(role);

  const amountReceived = payments
    .filter((p) => p.status === "confirmed")
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const outstanding = Math.max(0, Number(deal.amount_confirmed) - amountReceived);
  const overdue = deal.sales_stage !== "lost" && isOverdueDate(deal.next_followup_date);

  const handleStageChange = async (newStage: SalesStage) => {
    setStageUpdating(true);
    const res = await updateDealStageAction(workspace.id, deal.id, newStage);
    setStageUpdating(false);
    if (!res.success) {
      toast.error(res.error || "Could not update stage");
      return;
    }
    toast.success("Stage updated and logged to timeline");
    router.refresh();
  };

  const handleDelete = async () => {
    setDeleting(true);
    const res = await deleteDealAction(workspace.id, deal.id);
    setDeleting(false);
    if (!res.success) {
      toast.error(res.error || "Failed to delete deal");
      setConfirmDeleteOpen(false);
      return;
    }
    toast.success("Deal deleted");
    router.push(`/workspaces/${workspace.id}/pipeline`);
  };

  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actSummary.trim()) {
      toast.error("Please enter a summary of the interaction");
      return;
    }
    setLoggingAct(true);
    const res = await logActivityAction(workspace.id, {
      deal_id: deal.id,
      company_id: deal.company_id,
      contact_id: deal.primary_contact_id || null,
      activity_type: actType,
      summary: actSummary.trim(),
      next_followup_date: actNextFollowup || null,
      sponsor_responded:
        actResponded === "yes" ? true : actResponded === "no" ? false : null,
    });
    setLoggingAct(false);
    if (!res.success) {
      toast.error(res.error || "Could not log activity");
      return;
    }
    toast.success("Activity logged");
    setActSummary("");
    setActNextFollowup("");
    setActResponded("unknown");
    router.refresh();
  };

  const setQuickDate = (daysAhead: number) => {
    setActNextFollowup(format(addDays(new Date(), daysAhead), "yyyy-MM-dd"));
  };

  return (
    <div>
      <PageHeader
        title={deal.company?.name || "Sponsorship Deal"}
        description={
          deal.package?.name
            ? `${deal.package.name} · ${deal.company?.industry || "Sponsor"}`
            : deal.custom_package_name || deal.company?.industry || "Sponsorship Opportunity"
        }
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspace.id}/overview` },
          { label: "Pipeline", href: `/workspaces/${workspace.id}/pipeline` },
          { label: deal.company?.name || "Deal" },
        ]}
        actions={
          <>
            {canEdit && (
              <select
                value={deal.sales_stage}
                disabled={stageUpdating}
                onChange={(e) => handleStageChange(e.target.value as SalesStage)}
                className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 shadow-sm"
              >
                {SALES_STAGES.map((s) => (
                  <option key={s.value} value={s.value}>
                    Stage: {s.label}
                  </option>
                ))}
              </select>
            )}
            {canEdit && (
              <DealFormDialog
                workspaceId={workspace.id}
                companies={companies}
                contacts={contacts}
                members={members}
                packages={packages}
                deal={deal}
                trigger={
                  <Button variant="outline" size="sm">
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Deal
                  </Button>
                }
              />
            )}
            {canDelete && (
              <Button
                variant="outline"
                size="sm"
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            )}
          </>
        }
      />

      {/* Financial Summary Strip */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "Quoted", value: deal.amount_quoted, tone: "text-slate-900" },
          { label: "Negotiated", value: deal.amount_negotiated, tone: "text-slate-900" },
          { label: "Confirmed", value: deal.amount_confirmed, tone: "text-emerald-700" },
          { label: "Cash Received", value: amountReceived, tone: "text-blue-700" },
          { label: "Outstanding", value: outstanding, tone: outstanding > 0 ? "text-amber-700" : "text-slate-500" },
        ].map((metric) => (
          <Card key={metric.label} className="p-4">
            <p className="text-xs font-medium text-slate-500">{metric.label}</p>
            <p className={`mt-1 text-lg font-semibold tabular-nums ${metric.tone}`}>
              {formatCurrency(metric.value, workspace.currency)}
            </p>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Deal Details & Context */}
        <div className="space-y-6 lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Deal Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Stage</span>
                <StageBadge stage={deal.sales_stage} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Payment Status</span>
                <PaymentStatusBadge status={deal.payment_status} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Priority</span>
                <PriorityBadge priority={deal.priority} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Deal Owner</span>
                <span className="font-medium text-slate-900">
                  {deal.owner?.profile?.full_name || "Unassigned"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Company</span>
                <Link
                  href={`/workspaces/${workspace.id}/companies/${deal.company_id}`}
                  className="font-medium text-blue-600 hover:underline"
                >
                  {deal.company?.name}
                </Link>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <CalendarClock className="h-3.5 w-3.5" /> Next Follow-Up
                </span>
                <span
                  className={
                    overdue ? "font-semibold text-rose-600 tabular-nums" : "text-slate-800 tabular-nums"
                  }
                >
                  {formatDate(deal.next_followup_date)}
                  {overdue ? " (Overdue)" : ""}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Expected Close</span>
                <span className="tabular-nums text-slate-800">
                  {formatDate(deal.expected_close_date)}
                </span>
              </div>

              {deal.next_action && (
                <div className="rounded-md border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-950">
                  <p className="font-semibold text-blue-900">Next Scheduled Action</p>
                  <p className="mt-0.5">{deal.next_action}</p>
                </div>
              )}

              {deal.loss_reason && (
                <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  <p className="font-semibold">Loss Reason</p>
                  <p className="mt-0.5">{deal.loss_reason}</p>
                </div>
              )}

              {deal.notes && (
                <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-700">
                  <p className="font-semibold text-slate-800">Notes</p>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed">{deal.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {deal.primary_contact && (
            <Card>
              <CardHeader>
                <CardTitle>Primary Contact</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <p className="text-sm font-semibold text-slate-900">{deal.primary_contact.name}</p>
                {deal.primary_contact.designation && (
                  <p className="text-slate-500">{deal.primary_contact.designation}</p>
                )}
                {deal.primary_contact.email && (
                  <a
                    href={`mailto:${deal.primary_contact.email}`}
                    className="flex items-center gap-1.5 text-blue-600 hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {deal.primary_contact.email}
                  </a>
                )}
                {deal.primary_contact.phone && (
                  <p className="flex items-center gap-1.5 text-slate-700">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {deal.primary_contact.phone}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Deliverables Snapshot Preview */}
          <Card>
            <CardHeader>
              <CardTitle>Deliverables ({deliverables.length})</CardTitle>
              <CardDescription>Committed items linked to this sponsor</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {deliverables.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No deliverables snapshotted yet. Assign a package in Phase 2 Operations.
                </p>
              ) : (
                deliverables.map((del) => (
                  <div
                    key={del.id}
                    className="flex items-center justify-between gap-2 rounded border border-slate-200 px-2.5 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-slate-800">{del.title}</span>
                    <DeliverableStatusBadge status={del.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Activity Logger + Timeline + Payments History */}
        <div className="space-y-6 lg:col-span-2">
          {canLog && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquarePlus className="h-4 w-4 text-blue-600" />
                  Log Call, Email, Meeting, or Note
                </CardTitle>
                <CardDescription>
                  Record sponsor interactions and schedule your next follow-up in one step.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleLogActivity} className="space-y-3.5">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor="act-type">Interaction Type</Label>
                      <select
                        id="act-type"
                        value={actType}
                        onChange={(e) => setActType(e.target.value as ActivityType)}
                        className="flex h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs shadow-sm"
                      >
                        <option value="call">Call</option>
                        <option value="email">Email</option>
                        <option value="meeting">Meeting</option>
                        <option value="whatsapp">WhatsApp</option>
                        <option value="note">Internal Note</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="act-resp">Did Sponsor Respond?</Label>
                      <select
                        id="act-resp"
                        value={actResponded}
                        onChange={(e) => setActResponded(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs shadow-sm"
                      >
                        <option value="unknown">Not applicable</option>
                        <option value="yes">Yes — Sponsor responded</option>
                        <option value="no">No — Unanswered outreach</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="act-next">Next Follow-Up Date</Label>
                      <Input
                        id="act-next"
                        type="date"
                        value={actNextFollowup}
                        onChange={(e) => setActNextFollowup(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 mr-1">Quick schedule:</span>
                    {[
                      { label: "Tomorrow", days: 1 },
                      { label: "In 3 days", days: 3 },
                      { label: "In 5 days", days: 5 },
                      { label: "In 7 days", days: 7 },
                    ].map((chip) => (
                      <button
                        key={chip.days}
                        type="button"
                        onClick={() => setQuickDate(chip.days)}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="act-summary">Summary & Key Takeaways *</Label>
                    <Textarea
                      id="act-summary"
                      rows={3}
                      placeholder="Discussed Gold tier pricing; brand manager requested audience deck by Friday..."
                      value={actSummary}
                      onChange={(e) => setActSummary(e.target.value)}
                    />
                  </div>

                  <div className="flex justify-end">
                    <Button type="submit" variant="navy" size="sm" disabled={loggingAct}>
                      {loggingAct && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Save Activity
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Chronological Activity Timeline */}
          <Card>
            <CardHeader>
              <CardTitle>Activity Timeline ({activities.length})</CardTitle>
              <CardDescription>
                Every call, email, meeting, payment update, and pipeline stage transition
              </CardDescription>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <p className="text-sm text-slate-500">No activities logged for this deal yet.</p>
              ) : (
                <ol className="relative border-l border-slate-200 ml-2 space-y-5">
                  {activities.map((act) => (
                    <li key={act.id} className="ml-5">
                      <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-blue-500" />
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="text-[11px] capitalize">
                          {act.activity_type.replace("_", " ")}
                        </Badge>
                        {act.sponsor_responded === true && (
                          <Badge variant="success" className="text-[11px] gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Responded
                          </Badge>
                        )}
                        <span className="text-xs text-slate-500">
                          {formatDateTime(act.activity_date)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-800 whitespace-pre-wrap">
                        {act.summary}
                      </p>
                      {act.next_followup_date && (
                        <p className="mt-1 text-xs text-slate-500">
                          Scheduled next follow-up: {formatDate(act.next_followup_date)}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          {/* Payment Records Read-Only Summary */}
          {payments.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Recorded Payments ({payments.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(p.amount, workspace.currency)} · {p.payment_method}
                      </p>
                      <p className="text-slate-500">
                        {formatDate(p.payment_date)}
                        {p.reference_number ? ` · Ref: ${p.reference_number}` : ""}
                      </p>
                    </div>
                    <Badge variant={p.status === "confirmed" ? "success" : "secondary"}>
                      {p.status}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Delete Sponsorship Deal?"
        description="This permanently removes the deal along with its linked activities and deliverables."
        confirmLabel="Delete Deal"
        onConfirm={handleDelete}
        loading={deleting}
      />
    </div>
  );
}
