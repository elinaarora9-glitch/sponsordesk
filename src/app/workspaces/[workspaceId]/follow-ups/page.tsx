import Link from "next/link";
import { Bell, CalendarClock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import { classifyFollowUpBucket, evaluateDealIntelligence } from "@/lib/domain/followup-rules";
import { formatDate } from "@/lib/utils";
import type { Deal } from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StageBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function FollowUpsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const { data: deals } = await supabase
    .from("deals")
    .select(
      "*, company:companies(id, name), primary_contact:contacts(id, name), owner:members(id, profile:profiles(full_name))"
    )
    .eq("workspace_id", workspaceId)
    .neq("sales_stage", "lost")
    .order("next_followup_date", { ascending: true, nullsFirst: false });

  const list = (deals as unknown as Deal[]) || [];
  const buckets = {
    overdue: list.filter((d) => classifyFollowUpBucket(d) === "overdue"),
    due_today: list.filter((d) => classifyFollowUpBucket(d) === "due_today"),
    upcoming: list.filter((d) => classifyFollowUpBucket(d) === "upcoming"),
    waiting_response: list.filter((d) => classifyFollowUpBucket(d) === "waiting_response"),
    no_followup: list.filter((d) => classifyFollowUpBucket(d) === "no_followup"),
  };

  const groups = [
    { key: "overdue", title: "Overdue", items: buckets.overdue, badge: "destructive" as const },
    { key: "due_today", title: "Due Today", items: buckets.due_today, badge: "warning" as const },
    { key: "upcoming", title: "Upcoming", items: buckets.upcoming, badge: "default" as const },
    { key: "waiting_response", title: "Waiting for Response", items: buckets.waiting_response, badge: "secondary" as const },
    { key: "no_followup", title: "No Follow-Up Scheduled", items: buckets.no_followup, badge: "outline" as const },
  ];

  return (
    <div>
      <PageHeader
        title="Follow-ups"
        description="Live follow-up queue and intelligence alerts. Open any deal to log outreach and schedule the next date (Quick Follow-Up Drawer expands in Phase 2)."
        breadcrumbs={[
          { label: session.workspace.name, href: `/workspaces/${workspaceId}/overview` },
          { label: "Follow-ups" },
        ]}
      />

      {list.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No active deals to follow up"
          description="Deals added to your sponsorship pipeline will automatically appear in follow-up buckets here."
        />
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <Card key={group.key}>
              <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
                <CardTitle className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-slate-500" />
                  {group.title}
                </CardTitle>
                <Badge variant={group.badge}>{group.items.length}</Badge>
              </CardHeader>
              <CardContent>
                {group.items.length === 0 ? (
                  <p className="text-xs text-slate-500">No deals in this bucket.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {group.items.map((deal) => {
                      const alerts = evaluateDealIntelligence(deal);
                      return (
                        <Link
                          key={deal.id}
                          href={`/workspaces/${workspaceId}/deals/${deal.id}`}
                          className="flex flex-col gap-2 py-3 hover:bg-slate-50/80 px-2 -mx-2 rounded sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {deal.company?.name}
                              </span>
                              <StageBadge stage={deal.sales_stage} />
                              {alerts[0] && (
                                <Badge
                                  variant={alerts[0].severity === "critical" ? "destructive" : "warning"}
                                  className="text-[11px]"
                                >
                                  {alerts[0].message}
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-slate-500">
                              Contact: {deal.primary_contact?.name || "—"} · Owner:{" "}
                              {deal.owner?.profile?.full_name || "Unassigned"} ·{" "}
                              {deal.next_action || alerts[0]?.suggestedAction || "Open deal to log next step"}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs font-medium text-slate-700 tabular-nums">
                            {formatDate(deal.next_followup_date)}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
