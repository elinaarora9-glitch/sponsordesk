import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import {
  CompaniesClient,
  type EnrichedCompany,
} from "@/components/features/companies/companies-client";
import type { Company } from "@/types/database";

export default async function CompaniesPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const [{ data: companies }, { data: contacts }, { data: orgDeals }] = await Promise.all([
    supabase
      .from("companies")
      .select("*")
      .eq("organization_id", session.workspace.organization_id)
      .order("name", { ascending: true }),
    supabase
      .from("contacts")
      .select("id, company_id, email")
      .eq("organization_id", session.workspace.organization_id),
    supabase
      .from("deals")
      .select("id, company_id, workspace_id, sales_stage")
      .in("sales_stage", [
        "prospect",
        "researching",
        "contacted",
        "replied",
        "meeting_scheduled",
        "negotiating",
        "won",
        "lost",
      ]),
  ]);

  const enriched: EnrichedCompany[] = ((companies as Company[]) || []).map((c) => {
    const companyContacts = (contacts || []).filter((ct) => ct.company_id === c.id);
    const activeDeals = (orgDeals || []).filter(
      (d) => d.company_id === c.id && d.workspace_id === workspaceId
    );
    const previouslySponsored = (orgDeals || []).some(
      (d) => d.company_id === c.id && d.workspace_id !== workspaceId && d.sales_stage === "won"
    );

    return {
      ...c,
      contactsCount: companyContacts.length,
      activeDealsCount: activeDeals.length,
      previouslySponsored,
      contactEmails: companyContacts
        .map((ct) => ct.email)
        .filter((e): e is string => Boolean(e)),
    };
  });

  return <CompaniesClient companies={enriched} />;
}
