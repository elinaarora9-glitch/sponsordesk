import Link from "next/link";
import { CheckSquare, Download } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import { calculateFulfilmentPercentage } from "@/lib/domain/financials";
import { formatDate, isOverdueDate } from "@/lib/utils";
import type { DealDeliverable } from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { DeliverableStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function DeliverablesPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const { data: deliverables } = await supabase
    .from("deal_deliverables")
    .select(
      "*, deal:deals(id, company:companies(name)), owner:members(id, profile:profiles(full_name))"
    )
    .eq("workspace_id", workspaceId)
    .order("due_date", { ascending: true, nullsFirst: false });

  const list = (deliverables as unknown as (DealDeliverable & {
    deal?: { id: string; company?: { name: string } };
    owner?: { profile?: { full_name: string } };
  })[]) || [];

  const summary = calculateFulfilmentPercentage(list);

  return (
    <div>
      <PageHeader
        title="Deliverables"
        description="Central fulfilment ledger separate from sales stages. Interactive multi-view assignment & proof uploads arrive in Phase 2."
        breadcrumbs={[
          { label: session.workspace.name, href: `/workspaces/${workspaceId}/overview` },
          { label: "Deliverables" },
        ]}
        actions={
          <Button variant="outline" size="sm" asChild>
            <a href={`/api/workspaces/${workspaceId}/export/deliverables`} download>
              <Download className="h-4 w-4" />
              Export CSV
            </a>
          </Button>
        }
      />

      {list.length > 0 && (
        <Card className="mb-5 p-4">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium text-slate-700">
              Overall Workspace Fulfilment ({summary.completed} of {summary.total} completed)
            </span>
            <span className="font-semibold text-slate-900 tabular-nums">{summary.percentage}%</span>
          </div>
          <Progress value={summary.percentage} />
        </Card>
      )}

      {list.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No sponsor deliverables yet"
          description="Deliverables snapshotted onto won sponsorship deals will be tracked here."
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sponsor</TableHead>
                <TableHead>Deliverable</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((del) => {
                const overdue = del.status !== "completed" && isOverdueDate(del.due_date);
                return (
                  <TableRow key={del.id}>
                    <TableCell>
                      {del.deal ? (
                        <Link
                          href={`/workspaces/${workspaceId}/deals/${del.deal.id}`}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          {del.deal.company?.name || "Sponsor"}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="font-medium text-slate-900">{del.title}</TableCell>
                    <TableCell className="text-xs text-slate-600">{del.category}</TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {del.owner?.profile?.full_name || "Unassigned"}
                    </TableCell>
                    <TableCell
                      className={`text-xs tabular-nums ${
                        overdue ? "font-semibold text-rose-600" : "text-slate-600"
                      }`}
                    >
                      {formatDate(del.due_date)}
                      {overdue ? " (Overdue)" : ""}
                    </TableCell>
                    <TableCell>
                      <DeliverableStatusBadge status={del.status} />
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
