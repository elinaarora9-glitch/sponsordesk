"use server";

import { revalidatePath } from "next/cache";
import { getActionWorkspaceContext } from "@/lib/supabase/workspace-guard";
import { canCreateRecords } from "@/lib/auth/permissions";
import { activitySchema } from "@/lib/validations/schemas";
import type { ActionResult } from "@/actions/auth";

export async function logActivityAction(
  workspaceId: string,
  rawValues: Record<string, unknown>
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canCreateRecords(ctx.role)) {
      return { success: false, error: "Viewers cannot log activities" };
    }

    const parsed = activitySchema.safeParse(rawValues);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || "Invalid activity input" };
    }

    const v = parsed.data;
    const { data, error } = await ctx.supabase
      .from("activities")
      .insert({
        workspace_id: workspaceId,
        deal_id: v.deal_id || null,
        company_id: v.company_id || null,
        contact_id: v.contact_id || null,
        created_by: ctx.userId,
        activity_type: v.activity_type,
        summary: v.summary,
        activity_date: v.activity_date || new Date().toISOString(),
        next_followup_date: v.next_followup_date || null,
        sponsor_responded: v.sponsor_responded ?? null,
      })
      .select("id")
      .single();

    if (error || !data) {
      return { success: false, error: error?.message || "Failed to log activity" };
    }

    revalidatePath(`/workspaces/${workspaceId}/overview`);
    revalidatePath(`/workspaces/${workspaceId}/pipeline`);
    revalidatePath(`/workspaces/${workspaceId}/follow-ups`);
    if (v.deal_id) revalidatePath(`/workspaces/${workspaceId}/deals/${v.deal_id}`);
    if (v.company_id) revalidatePath(`/workspaces/${workspaceId}/companies/${v.company_id}`);

    return { success: true, data: { id: data.id } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to log activity" };
  }
}
