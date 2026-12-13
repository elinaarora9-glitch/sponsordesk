import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import { PipelineClient } from "@/components/features/pipeline/pipeline-client";
import type { Company, Contact, Deal, Member, Package } from "@/types/database";

export default async function PipelinePage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const [{ data: deals }, { data: companies }, { data: contacts }, { data: members }, { data: packages }] =
    await Promise.all([
      supabase
        .from("deals")
        .select(
          "*, company:companies(id, name, industry, city, domain, website), primary_contact:contacts(id, name, designation, email, phone), owner:members(id, user_id, workspace_id, role, joined_at, profile:profiles(id, email, full_name, avatar_url)), package:packages(id, name, tier, price)"
        )
        .eq("workspace_id", workspaceId)
        .order("stage_order", { ascending: true })
        .order("updated_at", { ascending: false }),
      supabase
        .from("companies")
        .select("id, name, industry")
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
        .eq("workspace_id", workspaceId)
        .order("joined_at"),
      supabase
        .from("packages")
        .select("id, name, price")
        .eq("workspace_id", workspaceId)
        .eq("is_active", true)
        .order("sort_order"),
    ]);

  return (
    <PipelineClient
      initialDeals={(deals as unknown as Deal[]) || []}
      companies={(companies as Pick<Company, "id" | "name" | "industry">[]) || []}
      contacts={(contacts as Pick<Contact, "id" | "company_id" | "name" | "designation">[]) || []}
      members={(members as unknown as Member[]) || []}
      packages={(packages as Pick<Package, "id" | "name" | "price">[]) || []}
    />
  );
}
