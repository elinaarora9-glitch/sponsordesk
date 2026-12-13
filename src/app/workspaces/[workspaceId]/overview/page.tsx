import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import {
  calculateFinancialOverview,
  calculatePipelineOverview,
  calculateTeamPerformance,
} from "@/lib/domain/financials";
import { OverviewClient } from "@/components/features/dashboard/overview-client";
import type { Activity, Deal, Member, Payment } from "@/types/database";

export default async function OverviewPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const [{ data: deals }, { data: payments }, { data: members }, { data: activities }] =
    await Promise.all([
      supabase
        .from("deals")
        .select(
          "*, company:companies(id, name, industry, city, domain, website), primary_contact:contacts(id, name, designation, email, phone), owner:members(id, user_id, workspace_id, role, joined_at, profile:profiles(id, email, full_name, avatar_url)), package:packages(id, name, tier, price)"
        )
        .eq("workspace_id", workspaceId),
      supabase.from("payments").select("id, amount, status").eq("workspace_id", workspaceId),
      supabase.from("members").select("*, profile:profiles(*)").eq("workspace_id", workspaceId),
      supabase
        .from("activities")
        .select("*, company:companies(id, name)")
        .eq("workspace_id", workspaceId)
        .order("activity_date", { ascending: false })
        .limit(100),
    ]);

  const dealsList = (deals as unknown as Deal[]) || [];
  const paymentsList = (payments as Pick<Payment, "id" | "amount" | "status">[]) || [];
  const membersList = (members as unknown as Member[]) || [];
  const activitiesList = (activities as unknown as Activity[]) || [];

  const financials = calculateFinancialOverview(
    Number(session.workspace.sponsorship_target_amount) || 0,
    dealsList,
    paymentsList
  );
  const pipeline = calculatePipelineOverview(dealsList);
  const teamPerformance = calculateTeamPerformance(membersList, dealsList, activitiesList);

  return (
    <OverviewClient
      financials={financials}
      pipeline={pipeline}
      deals={dealsList}
      teamPerformance={teamPerformance}
      recentActivities={activitiesList}
    />
  );
}
