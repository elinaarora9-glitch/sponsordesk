import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import {
  CompanyProfileClient,
  type HistoricalDealItem,
} from "@/components/features/companies/company-profile-client";
import type { Activity, Company, Contact, Deal } from "@/types/database";

export default async function CompanyDetailPage({
  params,
}: {
  params: Promise<{ workspaceId: string; companyId: string }>;
}) {
  const { workspaceId, companyId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const [{ data: company }, { data: contacts }, { data: allDeals }, { data: activities }] =
    await Promise.all([
      supabase
        .from("companies")
        .select("*")
        .eq("id", companyId)
        .eq("organization_id", session.workspace.organization_id)
        .single(),
      supabase
        .from("contacts")
        .select("*")
        .eq("company_id", companyId)
        .order("name", { ascending: true }),
      supabase
        .from("deals")
        .select("*, package:packages(id, name, tier, price), workspace:workspaces(id, name, edition, currency)")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),
      supabase
        .from("activities")
        .select("*")
        .eq("company_id", companyId)
        .order("activity_date", { ascending: false })
        .limit(50),
    ]);

  if (!company) {
    notFound();
  }

  const dealsList = (allDeals as unknown as HistoricalDealItem[]) || [];
  const currentDeals = dealsList.filter((d) => d.workspace_id === workspaceId) as Deal[];
  const pastDeals = dealsList.filter((d) => d.workspace_id !== workspaceId);

  return (
    <CompanyProfileClient
      company={company as Company}
      contacts={(contacts as Contact[]) || []}
      currentDeals={currentDeals}
      pastDeals={pastDeals}
      activities={(activities as Activity[]) || []}
    />
  );
}
