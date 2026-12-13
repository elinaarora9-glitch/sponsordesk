import Link from "next/link";
import { Archive, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Workspace } from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ArchivesPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const { data: editions } = await supabase
    .from("workspaces")
    .select("*")
    .eq("organization_id", session.workspace.organization_id)
    .order("edition", { ascending: false });

  const list = (editions as Workspace[]) || [];

  return (
    <div>
      <PageHeader
        title="Past Editions & Institutional Memory"
        description="All event editions sharing this organization's company and contact directory. Guided Edition Cloning launches in Phase 2."
        breadcrumbs={[
          { label: session.workspace.name, href: `/workspaces/${workspaceId}/overview` },
          { label: "Past Editions" },
        ]}
      />

      {list.length <= 1 ? (
        <EmptyState
          icon={Archive}
          title="No previous editions yet"
          description="When you clone a new edition in Phase 2, previous editions remain preserved here while companies and contacts carry forward seamlessly."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((ed) => (
            <Card key={ed.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{ed.name}</CardTitle>
                    <CardDescription>Edition {ed.edition}</CardDescription>
                  </div>
                  {ed.id === workspaceId ? (
                    <Badge variant="default">Current</Badge>
                  ) : ed.is_archived ? (
                    <Badge variant="secondary">Archived</Badge>
                  ) : (
                    <Badge variant="outline">Active</Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Target</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(ed.sponsorship_target_amount, ed.currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Event Date</span>
                  <span className="tabular-nums">{formatDate(ed.event_date)}</span>
                </div>
                {ed.id !== workspaceId && (
                  <Link
                    href={`/workspaces/${ed.id}/overview`}
                    className="mt-2 inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                  >
                    Inspect edition <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
