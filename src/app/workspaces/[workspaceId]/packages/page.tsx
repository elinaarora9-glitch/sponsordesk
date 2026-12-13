import { Package as PackageIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import { formatCurrency } from "@/lib/utils";
import type { Package } from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function PackagesPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const { data: packages } = await supabase
    .from("packages")
    .select("*, deliverables:package_deliverables(id, title, category, quantity)")
    .eq("workspace_id", workspaceId)
    .order("sort_order", { ascending: true });

  const list = (packages as unknown as (Package & {
    deliverables?: { id: string; title: string; category: string; quantity: number }[];
  })[]) || [];

  return (
    <div>
      <PageHeader
        title="Sponsorship Packages"
        description="Tier structure for this event edition. Interactive Package Builder & Deliverable Template editing arrives in Phase 2."
        breadcrumbs={[
          { label: session.workspace.name, href: `/workspaces/${workspaceId}/overview` },
          { label: "Packages" },
        ]}
      />

      {list.length === 0 ? (
        <EmptyState
          icon={PackageIcon}
          title="No packages configured"
          description="Sponsorship tiers for this workspace will appear here."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((pkg) => (
            <Card key={pkg.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{pkg.name}</CardTitle>
                    <CardDescription className="mt-1">{pkg.description || "Custom sponsorship tier"}</CardDescription>
                  </div>
                  <Badge variant={pkg.is_active ? "success" : "secondary"}>
                    {pkg.is_active ? "Active" : "Hidden"}
                  </Badge>
                </div>
                <p className="pt-2 text-2xl font-semibold text-slate-900 tabular-nums">
                  {pkg.price > 0
                    ? formatCurrency(pkg.price, session.workspace.currency)
                    : "In-Kind / Custom"}
                </p>
              </CardHeader>
              <CardContent className="flex-1 space-y-2 text-xs text-slate-600">
                {pkg.deliverables && pkg.deliverables.length > 0 ? (
                  <ul className="space-y-1.5">
                    {pkg.deliverables.map((d) => (
                      <li key={d.id} className="flex items-center justify-between gap-2">
                        <span>• {d.title}</span>
                        <Badge variant="outline" className="text-[10px]">
                          x{d.quantity}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-slate-400">No deliverable templates attached yet.</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
