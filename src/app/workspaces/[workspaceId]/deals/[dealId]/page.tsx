import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import { DealDetailClient } from "@/components/features/deals/deal-detail-client";
import type {
  Activity,
  Company,
  Contact,
  Deal,
  DealDeliverable,
  Member,
  Package,
  Payment,
} from "@/types/database";

export default async function DealDetailPage({
  params,
}: {
  params: Promise<{ workspaceId: string; dealId: string }>;
}) {
  const { workspaceId, dealId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const [
    { data: deal },
    { data: activities },
    { data: payments },
    { data: deliverables },
    { data: companies },
    { data: contacts },
    { data: members },
    { data: packages },
  ] = await Promise.all([
    supabase
      .from("deals")
      .select(
        "*, company:companies(id, name, industry, city, domain, website), primary_contact:contacts(id, name, designation, email, phone), owner:members(id, user_id, workspace_id, role, joined_at, profile:profiles(id, email, full_name, avatar_url)), package:packages(id, name, tier, price)"
      )
      .eq("id", dealId)
      .eq("workspace_id", workspaceId)
      .single(),
    supabase
      .from("activities")
      .select("*")
      .eq("deal_id", dealId)
      .eq("workspace_id", workspaceId)
      .order("activity_date", { ascending: false }),
    supabase
      .from("payments")
      .select("*")
      .eq("deal_id", dealId)
      .eq("workspace_id", workspaceId)
      .order("payment_date", { ascending: false }),
    supabase
      .from("deal_deliverables")
      .select("*")
      .eq("deal_id", dealId)
      .eq("workspace_id", workspaceId)
      .order("due_date", { ascending: true }),
    supabase
      .from("companies")
      .select("id, name")
      .eq("organization_id", session.workspace.organization_id)
      .order("name"),
    supabase
      .from("contacts")
      .select("id, company_id, name, designation")
      .eq("organization_id", session.workspace.organization_id)
      .order("name"),
    supabase
      .from("members")
      .select("*, profile:profiles(*)")
      .eq("workspace_id", workspaceId),
    supabase
      .from("packages")
      .select("id, name, price")
      .eq("workspace_id", workspaceId)
      .eq("is_active", true)
      .order("sort_order"),
  ]);

  if (!deal) {
    notFound();
  }

  return (
    <DealDetailClient
      deal={deal as unknown as Deal}
      activities={(activities as Activity[]) || []}
      payments={(payments as Payment[]) || []}
      deliverables={(deliverables as DealDeliverable[]) || []}
      companies={(companies as Pick<Company, "id" | "name">[]) || []}
      contacts={(contacts as Pick<Contact, "id" | "company_id" | "name" | "designation">[]) || []}
      members={(members as unknown as Member[]) || []}
      packages={(packages as Pick<Package, "id" | "name" | "price">[]) || []}
    />
  );
}
