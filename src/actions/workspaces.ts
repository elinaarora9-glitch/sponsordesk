"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActionWorkspaceContext } from "@/lib/supabase/workspace-guard";
import { canManageWorkspace } from "@/lib/auth/permissions";
import { workspaceSchema } from "@/lib/validations/schemas";
import type { ActionResult } from "@/actions/auth";

export async function createWorkspaceAction(
  rawValues: Record<string, unknown>
): Promise<ActionResult<{ workspaceId: string }>> {
  const parsed = workspaceSchema.safeParse(rawValues);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid workspace details" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "You must be signed in to create a workspace" };
  }

  const v = parsed.data;
  const { data: workspaceId, error } = await supabase.rpc("create_workspace_with_org", {
    p_name: v.name,
    p_event_name: v.event_name,
    p_edition: v.edition,
    p_event_date: v.event_date || null,
    p_event_end_date: v.event_end_date || null,
    p_target_amount: v.sponsorship_target_amount,
    p_currency: v.currency || "INR",
    p_description: v.description || null,
  });

  if (error || !workspaceId) {
    return { success: false, error: error?.message || "Failed to create workspace" };
  }

  revalidatePath("/workspaces");
  return { success: true, data: { workspaceId: workspaceId as string } };
}

export async function updateWorkspaceAction(
  workspaceId: string,
  rawValues: Record<string, unknown>
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canManageWorkspace(ctx.role)) {
      return { success: false, error: "Only workspace owners can update workspace settings" };
    }

    const parsed = workspaceSchema.safeParse(rawValues);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || "Invalid workspace details" };
    }

    const v = parsed.data;
    const { error } = await ctx.supabase
      .from("workspaces")
      .update({
        name: v.name,
        event_name: v.event_name,
        edition: v.edition,
        event_date: v.event_date || null,
        event_end_date: v.event_end_date || null,
        sponsorship_target_amount: v.sponsorship_target_amount,
        currency: v.currency,
        description: v.description || null,
      })
      .eq("id", workspaceId);

    if (error) {
      return { success: false, error: error.message };
    }

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "workspace_updated",
      entity_type: "workspace",
      entity_id: workspaceId,
      new_values: v,
    });

    revalidatePath(`/workspaces/${workspaceId}/settings`);
    revalidatePath(`/workspaces/${workspaceId}/overview`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to update workspace" };
  }
}
