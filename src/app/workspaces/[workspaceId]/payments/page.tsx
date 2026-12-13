import Link from "next/link";
import { CreditCard, Download } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Payment } from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function PaymentsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const { data: payments } = await supabase
    .from("payments")
    .select("*, deal:deals(id, company:companies(name))")
    .eq("workspace_id", workspaceId)
    .order("payment_date", { ascending: false });

  const list = (payments as unknown as (Payment & {
    deal?: { id: string; company?: { name: string } };
  })[]) || [];

  return (
    <div>
      <PageHeader
        title="Payments Ledger"
        description="Confirmed vs. pending sponsorship receipts. Full partial-payment recording & reconciliation tools land in Phase 2."
        breadcrumbs={[
          { label: session.workspace.name, href: `/workspaces/${workspaceId}/overview` },
          { label: "Payments" },
        ]}
        actions={
          <Button variant="outline" size="sm" asChild>
            <a href={`/api/workspaces/${workspaceId}/export/payments`} download>
              <Download className="h-4 w-4" />
              Export CSV
            </a>
          </Button>
        }
      />

      {list.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payments recorded yet"
          description="Sponsorship receipts and partial instalments will be tracked here."
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sponsor</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    {p.deal ? (
                      <Link
                        href={`/workspaces/${workspaceId}/deals/${p.deal.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {p.deal.company?.name || "Sponsor"}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-xs tabular-nums">{formatDate(p.payment_date)}</TableCell>
                  <TableCell className="text-xs">{p.payment_method}</TableCell>
                  <TableCell className="text-xs font-mono text-slate-600">
                    {p.reference_number || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={p.status === "confirmed" ? "success" : "secondary"}>
                      {p.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums text-slate-900">
                    {formatCurrency(p.amount, session.workspace.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
