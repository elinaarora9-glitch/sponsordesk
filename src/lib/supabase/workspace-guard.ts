import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Member, MemberRole, Profile, Workspace } from "@/types/database";

export interface WorkspaceSessionContext {
  userId: string;
  userEmail: string;
  profile: Profile | null;
  workspace: Workspace;
  member: Member;
  role: MemberRole;
  allWorkspaces: (Workspace & { role: MemberRole })[];
}

export async function requireWorkspaceAccess(
  workspaceId: string
): Promise<WorkspaceSessionContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/workspaces/${workspaceId}/overview`);
  }

  const [{ data: memberData }, { data: workspaceData }, { data: profileData }, { data: memberships }] =
    await Promise.all([
      supabase
        .from("members")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("user_id", user.id)
        .single(),
      supabase.from("workspaces").select("*").eq("id", workspaceId).single(),
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase
        .from("members")
        .select("role, workspace:workspaces(*)")
        .eq("user_id", user.id)
        .order("joined_at", { ascending: false }),
    ]);

  if (!memberData || !workspaceData) {
    redirect("/workspaces?error=access_denied");
  }

  const allWorkspaces: (Workspace & { role: MemberRole })[] = (memberships || [])
    .map((row: Record<string, unknown>) => {
      const ws = row.workspace as Workspace | null;
      if (!ws) return null;
      return { ...ws, role: row.role as MemberRole };
    })
    .filter((item): item is Workspace & { role: MemberRole } => item !== null);

  return {
    userId: user.id,
    userEmail: user.email || "",
    profile: (profileData as Profile) || null,
    workspace: workspaceData as Workspace,
    member: memberData as Member,
    role: memberData.role as MemberRole,
    allWorkspaces,
  };
}

export async function getActionWorkspaceContext(workspaceId: string): Promise<{
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  memberId: string;
  role: MemberRole;
  organizationId: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Authentication required");
  }

  const { data: member } = await supabase
    .from("members")
    .select("id, role, workspace:workspaces(organization_id)")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .single();

  if (!member) {
    throw new Error("You do not have access to this workspace");
  }

  const wsRecord = member.workspace as unknown as { organization_id: string } | null;
  if (!wsRecord?.organization_id) {
    throw new Error("Workspace organization not found");
  }

  return {
    supabase,
    userId: user.id,
    memberId: member.id,
    role: member.role as MemberRole,
    organizationId: wsRecord.organization_id,
  };
}
