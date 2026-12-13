import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import { TeamClient } from "@/components/features/team/team-client";
import type { Member, WorkspaceInvitation } from "@/types/database";

export default async function TeamPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  await requireWorkspaceAccess(workspaceId);
  const supabase = await createClient();

  const [{ data: members }, { data: invitations }] = await Promise.all([
    supabase
      .from("members")
      .select("*, profile:profiles(*)")
      .eq("workspace_id", workspaceId)
      .order("joined_at", { ascending: true }),
    supabase
      .from("workspace_invitations")
      .select("*")
      .eq("workspace_id", workspaceId)
      .is("accepted_at", null)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <TeamClient
      members={(members as unknown as Member[]) || []}
      invitations={(invitations as WorkspaceInvitation[]) || []}
    />
  );
}
