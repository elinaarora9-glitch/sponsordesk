"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActionWorkspaceContext } from "@/lib/supabase/workspace-guard";
import { canChangeRoles, canInviteRole, canManageTeam } from "@/lib/auth/permissions";
import { invitationSchema } from "@/lib/validations/schemas";
import type { MemberRole } from "@/types/database";
import type { ActionResult } from "@/actions/auth";

export async function inviteMemberAction(
  workspaceId: string,
  rawValues: { email: string; role: MemberRole }
): Promise<ActionResult<{ inviteUrl: string }>> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    const parsed = invitationSchema.safeParse(rawValues);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || "Invalid invitation" };
    }

    if (!canInviteRole(ctx.role, parsed.data.role)) {
      return {
        success: false,
        error: "You do not have permission to invite a member with this role",
      };
    }

    const emailNormalized = parsed.data.email.trim().toLowerCase();

    const { data: invitation, error } = await ctx.supabase
      .from("workspace_invitations")
      .insert({
        workspace_id: workspaceId,
        email: emailNormalized,
        role: parsed.data.role,
        invited_by: ctx.userId,
      })
      .select("id, token")
      .single();

    if (error || !invitation) {
      return { success: false, error: error?.message || "Failed to create invitation" };
    }

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "member_invited",
      entity_type: "invitation",
      entity_id: invitation.id,
      new_values: { email: emailNormalized, role: parsed.data.role },
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    revalidatePath(`/workspaces/${workspaceId}/team`);
    return {
      success: true,
      data: { inviteUrl: `${baseUrl}/invite/${invitation.token}` },
    };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to send invite" };
  }
}

export async function revokeInvitationAction(
  workspaceId: string,
  invitationId: string
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canManageTeam(ctx.role)) {
      return { success: false, error: "Only owners and leads can revoke invitations" };
    }

    const { error } = await ctx.supabase
      .from("workspace_invitations")
      .delete()
      .eq("id", invitationId)
      .eq("workspace_id", workspaceId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/workspaces/${workspaceId}/team`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to revoke" };
  }
}

export async function updateMemberRoleAction(
  workspaceId: string,
  memberId: string,
  newRole: MemberRole
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canChangeRoles(ctx.role)) {
      return { success: false, error: "Only workspace owners can modify member roles" };
    }

    const { data: target } = await ctx.supabase
      .from("members")
      .select("id, user_id, role")
      .eq("id", memberId)
      .eq("workspace_id", workspaceId)
      .single();

    if (!target) {
      return { success: false, error: "Member not found" };
    }

    if (target.user_id === ctx.userId && newRole !== "owner") {
      const { count } = await ctx.supabase
        .from("members")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .eq("role", "owner");
      if ((count || 0) <= 1) {
        return {
          success: false,
          error: "Assign another Owner before stepping down from the Owner role.",
        };
      }
    }

    const { error } = await ctx.supabase
      .from("members")
      .update({ role: newRole })
      .eq("id", memberId)
      .eq("workspace_id", workspaceId);

    if (error) {
      return { success: false, error: error.message };
    }

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "member_role_changed",
      entity_type: "member",
      entity_id: memberId,
      old_values: { role: target.role },
      new_values: { role: newRole },
    });

    revalidatePath(`/workspaces/${workspaceId}/team`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to update role" };
  }
}

export async function removeMemberAction(
  workspaceId: string,
  memberId: string
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canChangeRoles(ctx.role)) {
      return { success: false, error: "Only workspace owners can remove members" };
    }

    if (memberId === ctx.memberId) {
      return { success: false, error: "You cannot remove yourself from the workspace" };
    }

    const { error } = await ctx.supabase
      .from("members")
      .delete()
      .eq("id", memberId)
      .eq("workspace_id", workspaceId);

    if (error) {
      return { success: false, error: error.message };
    }

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "member_removed",
      entity_type: "member",
      entity_id: memberId,
    });

    revalidatePath(`/workspaces/${workspaceId}/team`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to remove member" };
  }
}

export async function acceptInvitationAction(
  token: string
): Promise<ActionResult<{ workspaceId: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Please sign in to accept this invitation" };
  }

  const { data: workspaceId, error } = await supabase.rpc("accept_workspace_invitation", {
    p_token: token,
  });

  if (error || !workspaceId) {
    return { success: false, error: error?.message || "Could not accept invitation" };
  }

  revalidatePath("/workspaces");
  return { success: true, data: { workspaceId: workspaceId as string } };
}
