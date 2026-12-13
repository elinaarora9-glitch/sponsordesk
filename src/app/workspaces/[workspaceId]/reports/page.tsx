import { Download } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import { calculateFinancialOverview, calculatePipelineOverview } from "@/lib/domain/financials";
import { formatCurrency } from "@/lib/utils";
import { SALES_STAGES, type Deal, type Payment } from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const [{ data: deals }, { data: payments }] = await Promise.all([
    supabase
      .from("deals")
      .select("id, sales_stage, amount_quoted, amount_negotiated, amount_confirmed")
      .eq("workspace_id", workspaceId),
    supabase.from("payments").select("amount, status").eq("workspace_id", workspaceId),
  ]);

  const dealsList = (deals as Pick<Deal, "id" | "sales_stage" | "amount_quoted" | "amount_negotiated" | "amount_confirmed">[]) || [];
  const paymentsList = (payments as Pick<Payment, "amount" | "status">[]) || [];

  const fin = calculateFinancialOverview(
    Number(session.workspace.sponsorship_target_amount) || 0,
    dealsList,
    paymentsList
  );
  const pipe = calculatePipelineOverview(dealsList);

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        description="Live revenue and pipeline summary with CSV exports. Interactive Recharts visualizations & cross-edition retention reports arrive in Phase 2."
        breadcrumbs={[
          { label: session.workspace.name, href: `/workspaces/${workspaceId}/overview` },
          { label: "Reports & Analytics" },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            {(["deals", "payments", "companies", "deliverables", "activities"] as const).map(
              (entity) => (
                <Button key={entity} variant="outline" size="sm" asChild>
                  <a href={`/api/workspaces/${workspaceId}/export/${entity}`} download>
                    <Download className="h-3.5 w-3.5" />
                    {entity.charAt(0).toUpperCase() + entity.slice(1)} CSV
                  </a>
                </Button>
              )
            )}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Confirmed Revenue vs. Received Cash</CardTitle>
            <CardDescription>
              Clearly separates signed sponsorship commitments from settled cash receipts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {[
              { label: "Sponsorship Target", val: fin.targetAmount },
              { label: "Confirmed Sponsorship Value", val: fin.totalConfirmed },
              { label: "Cash Received (Confirmed Payments)", val: fin.amountReceived },
              { label: "Outstanding Balance", val: fin.outstandingAmount },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
                <span className="text-slate-600">{row.label}</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(row.val, session.workspace.currency)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pipeline Breakdown by Stage</CardTitle>
            <CardDescription>
              Overall conversion rate: <strong className="text-slate-900">{pipe.conversionRatePct}%</strong>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            {SALES_STAGES.map((stage) => {
              const stageDeals = dealsList.filter((d) => d.sales_stage === stage.value);
              const stageSum = stageDeals.reduce(
                (s, d) =>
                  s +
                  (Number(d.amount_confirmed) ||
                    Number(d.amount_negotiated) ||
                    Number(d.amount_quoted)),
                0
              );
              return (
                <div key={stage.value} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-slate-700">
                    <span className={`h-2 w-2 rounded-full ${stage.dotColor}`} />
                    {stage.label} ({stageDeals.length})
                  </span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {formatCurrency(stageSum, session.workspace.currency)}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
