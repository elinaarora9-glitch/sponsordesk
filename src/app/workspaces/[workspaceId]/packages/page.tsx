import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import type {
  Package,
  PackageDeliverable,
  PackageWithDeliverables,
} from "@/types/database";
import { PackagesClient } from "@/components/features/packages/packages-client";

export default async function PackagesPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const [{ data: packages }, { data: deals }] = await Promise.all([
    supabase
      .from("packages")
      .select(
        "*, deliverables:package_deliverables(id, package_id, title, description, category, quantity, due_offset_days, created_at)"
      )
      .eq("workspace_id", workspaceId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("deals")
      .select("id, package_id")
      .eq("workspace_id", workspaceId)
      .not("package_id", "is", null),
  ]);

  const dealCounts = new Map<string, number>();
  for (const row of (deals as { id: string; package_id: string | null }[]) || []) {
    if (row.package_id) {
      dealCounts.set(row.package_id, (dealCounts.get(row.package_id) || 0) + 1);
    }
  }

  const rawList =
    (packages as unknown as (Package & {
      deliverables?: PackageDeliverable[];
    })[]) || [];

  const enriched: PackageWithDeliverables[] = rawList.map((pkg) => ({
    ...pkg,
    price: Number(pkg.price) || 0,
    custom_benefits: pkg.custom_benefits || [],
    deliverables: [...(pkg.deliverables || [])].sort((a, b) =>
      (a.created_at || "").localeCompare(b.created_at || "")
    ),
    dealsCount: dealCounts.get(pkg.id) || 0,
  }));

  return <PackagesClient packages={enriched} />;
}
