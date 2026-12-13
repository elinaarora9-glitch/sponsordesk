"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useWorkspace } from "@/components/layout/workspace-provider";
import {
  daysSince,
  formatCurrency,
  formatDate,
  formatDateTime,
  isDueToday,
  isOverdueDate,
} from "@/lib/utils";
import type {
  FinancialOverview,
  MemberPerformanceRow,
  PipelineOverview,
} from "@/lib/domain/financials";
import type { Activity, Deal } from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { PriorityBadge, StageBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function OverviewClient({
  financials,
  pipeline,
  deals,
  teamPerformance,
  recentActivities,
}: {
  financials: FinancialOverview;
  pipeline: PipelineOverview;
  deals: Deal[];
  teamPerformance: MemberPerformanceRow[];
  recentActivities: Activity[];
}) {
  const { workspace } = useWorkspace();
  const base = `/workspaces/${workspace.id}`;

  const activeDeals = deals.filter((d) => d.sales_stage !== "lost");
  const dueTodayDeals = activeDeals.filter((d) => isDueToday(d.next_followup_date));
  const overdueDeals = activeDeals.filter((d) => isOverdueDate(d.next_followup_date));
  const meetingDeals = activeDeals.filter((d) => d.sales_stage === "meeting_scheduled");
  const highPriorityDeals = activeDeals.filter(
    (d) => (d.priority === "high" || d.priority === "urgent") && d.sales_stage !== "won"
  );
  const inactiveDeals = activeDeals.filter((d) => {
    if (d.sales_stage === "won") return false;
    const days = daysSince(d.last_activity_at || d.created_at);
    return days !== null && days >= 7;
  });

  const renderDealActionList = (list: Deal[], emptyMessage: string) => {
    if (list.length === 0) {
      return <p className="py-6 text-center text-xs text-slate-500">{emptyMessage}</p>;
    }
    return (
      <div className="divide-y divide-slate-100">
        {list.slice(0, 8).map((deal) => (
          <Link
            key={deal.id}
            href={`${base}/deals/${deal.id}`}
            className="flex flex-col gap-2 py-3 hover:bg-slate-50/80 px-2 -mx-2 rounded transition-colors sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-medium text-slate-900">
                  {deal.company?.name || "Unknown Company"}
                </span>
                <StageBadge stage={deal.sales_stage} />
                <PriorityBadge priority={deal.priority} />
              </div>
              <p className="truncate text-xs text-slate-500">
                {deal.next_action || "No next action noted"} · Owner:{" "}
                {deal.owner?.profile?.full_name || "Unassigned"}
              </p>
            </div>
            <div className="shrink-0 text-right tabular-nums">
              <p className="text-xs font-semibold text-slate-900">
                {formatCurrency(
                  deal.amount_confirmed || deal.amount_negotiated || deal.amount_quoted,
                  workspace.currency
                )}
              </p>
              <p className="text-[11px] text-slate-500">
                Follow-up: {formatDate(deal.next_followup_date, "dd MMM")}
              </p>
            </div>
          </Link>
        ))}
      </div>
    );
  };

  return (
    <div>
      <PageHeader
        title={`${workspace.name} — Campaign Overview`}
        description={`Edition ${workspace.edition}${
          workspace.event_date ? ` · Event starts ${formatDate(workspace.event_date)}` : ""
        }. Live metrics computed directly from deal and payment records.`}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/workspaces/${workspace.id}/export/deals`} download>
                <Download className="h-4 w-4" />
                Export Deals CSV
              </a>
            </Button>
            <Button variant="navy" size="sm" asChild>
              <Link href={`${base}/pipeline`}>
                Open Pipeline
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </>
        }
      />

      {/* 1. FINANCIAL OVERVIEW */}
      <section aria-label="Financial Overview" className="mb-6 space-y-4">
        <Card className="p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Target className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Sponsorship Target Progress</p>
                <p className="text-lg font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(financials.totalConfirmed, workspace.currency)}{" "}
                  <span className="text-sm font-normal text-slate-500">
                    confirmed of {formatCurrency(financials.targetAmount, workspace.currency)} target
                  </span>
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-2xl font-semibold text-blue-600 tabular-nums">
                {financials.targetCompletionPct}%
              </span>
              <p className="text-xs text-slate-500">Target completion</p>
            </div>
          </div>
          <Progress value={financials.targetCompletionPct} className="mt-4 h-2.5" />
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card className="p-4">
            <p className="text-xs font-medium text-slate-500">Total Quoted</p>
            <p className="mt-1.5 text-xl font-semibold text-slate-900 tabular-nums">
              {formatCurrency(financials.totalQuoted, workspace.currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Active & won proposals</p>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-medium text-slate-500">Total Negotiated</p>
            <p className="mt-1.5 text-xl font-semibold text-slate-900 tabular-nums">
              {formatCurrency(financials.totalNegotiated, workspace.currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">In negotiation & closed</p>
          </Card>

          <Card className="p-4 border-emerald-200/80">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-emerald-700">Confirmed Value</p>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-1.5 text-xl font-semibold text-emerald-800 tabular-nums">
              {formatCurrency(financials.totalConfirmed, workspace.currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">{pipeline.won} won sponsorship deals</p>
          </Card>

          <Card className="p-4 border-blue-200/80">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-blue-700">Cash Received</p>
              <Wallet className="h-4 w-4 text-blue-600" />
            </div>
            <p className="mt-1.5 text-xl font-semibold text-blue-800 tabular-nums">
              {formatCurrency(financials.amountReceived, workspace.currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Confirmed payment receipts</p>
          </Card>

          <Card className="p-4 border-amber-200/80">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-amber-800">Outstanding Balance</p>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-1.5 text-xl font-semibold text-amber-800 tabular-nums">
              {formatCurrency(financials.outstandingAmount, workspace.currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Confirmed minus received</p>
          </Card>
        </div>
      </section>

      {/* 2. PIPELINE OVERVIEW */}
      <section aria-label="Pipeline Overview" className="mb-6">
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <TrendingUp className="h-3.5 w-3.5" />
              Pipeline Snapshot
            </h2>
            <Link href={`${base}/pipeline`} className="text-xs font-medium text-blue-600 hover:underline">
              View board →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Prospects / Research", value: pipeline.prospects, tone: "text-slate-900" },
              { label: "Companies Contacted", value: pipeline.contacted, tone: "text-blue-700" },
              { label: "Active Negotiations", value: pipeline.activeNegotiations, tone: "text-amber-700" },
              { label: "Deals Won", value: pipeline.won, tone: "text-emerald-700" },
              { label: "Deals Lost", value: pipeline.lost, tone: "text-rose-700" },
              { label: "Conversion Rate", value: `${pipeline.conversionRatePct}%`, tone: "text-slate-900" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-md bg-slate-50 px-3 py-2.5">
                <p className="text-[11px] font-medium text-slate-500">{stat.label}</p>
                <p className={`mt-1 text-lg font-semibold tabular-nums ${stat.tone}`}>{stat.value}</p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* 3. TODAY'S ACTION CENTRE + RECENT ACTIVITY */}
      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Today&apos;s Action Centre</CardTitle>
            <CardDescription>
              Immediate follow-ups, overdue commitments, upcoming meetings, and stalled deals.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue={overdueDeals.length > 0 ? "overdue" : "today"}>
              <TabsList className="flex flex-wrap h-auto gap-1 justify-start">
                <TabsTrigger value="overdue" className="gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                  Overdue ({overdueDeals.length})
                </TabsTrigger>
                <TabsTrigger value="today" className="gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5 text-amber-600" />
                  Due Today ({dueTodayDeals.length})
                </TabsTrigger>
                <TabsTrigger value="meetings">Meetings ({meetingDeals.length})</TabsTrigger>
                <TabsTrigger value="priority" className="gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-orange-500" />
                  High Priority ({highPriorityDeals.length})
                </TabsTrigger>
                <TabsTrigger value="inactive">Inactive 7d+ ({inactiveDeals.length})</TabsTrigger>
              </TabsList>

              <TabsContent value="overdue">
                {renderDealActionList(overdueDeals, "No overdue follow-ups. Great job keeping momentum!")}
              </TabsContent>
              <TabsContent value="today">
                {renderDealActionList(dueTodayDeals, "No follow-ups scheduled for today.")}
              </TabsContent>
              <TabsContent value="meetings">
                {renderDealActionList(meetingDeals, "No deals currently in Meeting Scheduled stage.")}
              </TabsContent>
              <TabsContent value="priority">
                {renderDealActionList(highPriorityDeals, "No active high-priority deals right now.")}
              </TabsContent>
              <TabsContent value="inactive">
                {renderDealActionList(inactiveDeals, "All active deals have been updated within the past 7 days.")}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Recent Activity Feed */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Click any entry to jump straight to its deal or company.</CardDescription>
          </CardHeader>
          <CardContent>
            {recentActivities.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No activities recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {recentActivities.slice(0, 10).map((act) => {
                  const href = act.deal_id
                    ? `${base}/deals/${act.deal_id}`
                    : act.company_id
                    ? `${base}/companies/${act.company_id}`
                    : `${base}/pipeline`;
                  return (
                    <Link
                      key={act.id}
                      href={href}
                      className="block rounded-md border border-slate-100 p-2.5 hover:border-blue-200 hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="secondary" className="text-[10px] capitalize">
                          {act.activity_type.replace("_", " ")}
                        </Badge>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {formatDateTime(act.activity_date)}
                        </span>
                      </div>
                      {act.company?.name && (
                        <p className="mt-1 text-xs font-semibold text-slate-900">
                          {act.company.name}
                        </p>
                      )}
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{act.summary}</p>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 4. TEAM PERFORMANCE */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Team Performance</CardTitle>
            <CardDescription>
              Measured by confirmed sponsorship value, won deals, ownership, and completed follow-ups.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href={`${base}/team`}>Manage Team</Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {teamPerformance.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">
              No active sponsorship team members found.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Team Member</TableHead>
                  <TableHead className="text-right">Deals Assigned</TableHead>
                  <TableHead className="text-right">Deals Won</TableHead>
                  <TableHead className="text-right">Confirmed Sponsorship Value</TableHead>
                  <TableHead className="text-right">Follow-Ups Completed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teamPerformance.map((row) => (
                  <TableRow key={row.memberId}>
                    <TableCell>
                      <p className="font-medium text-slate-900">{row.name}</p>
                      <p className="text-xs capitalize text-slate-500">{row.role}</p>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{row.dealsAssigned}</TableCell>
                    <TableCell className="text-right tabular-nums font-medium text-emerald-700">
                      {row.dealsWon}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-semibold text-slate-900">
                      {formatCurrency(row.confirmedValue, workspace.currency)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-slate-600">
                      {row.followupsCompleted}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
