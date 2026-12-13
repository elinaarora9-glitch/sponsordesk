"use server";

import { revalidatePath } from "next/cache";
import { getActionWorkspaceContext } from "@/lib/supabase/workspace-guard";
import { canCreateRecords, canDeleteRecords, canEditDeal } from "@/lib/auth/permissions";
import { dealSchema } from "@/lib/validations/schemas";
import { SALES_STAGES, type SalesStage } from "@/types/database";
import type { ActionResult } from "@/actions/auth";

function stageLabel(stage: SalesStage): string {
  return SALES_STAGES.find((s) => s.value === stage)?.label || stage;
}

export async function createDealAction(
  workspaceId: string,
  rawValues: Record<string, unknown>
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canCreateRecords(ctx.role)) {
      return { success: false, error: "Viewers cannot create sponsorship deals" };
    }

    const parsed = dealSchema.safeParse(rawValues);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || "Invalid deal data" };
    }

    const v = parsed.data;
    const ownerMemberId =
      ctx.role === "member" ? ctx.memberId : v.owner_member_id || ctx.memberId;

    const { data: deal, error } = await ctx.supabase
      .from("deals")
      .insert({
        workspace_id: workspaceId,
        company_id: v.company_id,
        primary_contact_id: v.primary_contact_id || null,
        owner_member_id: ownerMemberId,
        package_id: v.package_id || null,
        custom_package_name: v.custom_package_name || null,
        sales_stage: v.sales_stage,
        amount_quoted: v.amount_quoted,
        amount_negotiated: v.amount_negotiated,
        amount_confirmed: v.sales_stage === "won" ? v.amount_confirmed || v.amount_negotiated || v.amount_quoted : v.amount_confirmed,
        priority: v.priority,
        next_followup_date: v.next_followup_date || null,
        next_action: v.next_action || null,
        expected_close_date: v.expected_close_date || null,
        loss_reason: v.loss_reason || null,
        notes: v.notes || null,
        created_by: ctx.userId,
        last_activity_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (error || !deal) {
      return { success: false, error: error?.message || "Failed to create deal" };
    }

    // Link company into workspace_companies automatically
    await ctx.supabase.from("workspace_companies").upsert(
      {
        workspace_id: workspaceId,
        company_id: v.company_id,
        owner_member_id: ownerMemberId,
      },
      { onConflict: "workspace_id,company_id" }
    );

    await ctx.supabase.from("activities").insert({
      workspace_id: workspaceId,
      deal_id: deal.id,
      company_id: v.company_id,
      contact_id: v.primary_contact_id || null,
      created_by: ctx.userId,
      activity_type: "status_change",
      summary: `Created sponsorship deal in stage "${stageLabel(v.sales_stage)}".`,
      metadata: { to_stage: v.sales_stage },
    });

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "deal_created",
      entity_type: "deal",
      entity_id: deal.id,
      new_values: { sales_stage: v.sales_stage, amount_quoted: v.amount_quoted },
    });

    revalidatePath(`/workspaces/${workspaceId}/pipeline`);
    revalidatePath(`/workspaces/${workspaceId}/overview`);
    revalidatePath(`/workspaces/${workspaceId}/companies/${v.company_id}`);
    return { success: true, data: { id: deal.id } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to create deal" };
  }
}

export async function updateDealStageAction(
  workspaceId: string,
  dealId: string,
  newStage: SalesStage
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);

    const { data: existing, error: fetchErr } = await ctx.supabase
      .from("deals")
      .select("id, company_id, primary_contact_id, owner_member_id, sales_stage, amount_negotiated, amount_quoted, amount_confirmed")
      .eq("id", dealId)
      .eq("workspace_id", workspaceId)
      .single();

    if (fetchErr || !existing) {
      return { success: false, error: "Deal not found" };
    }

    if (!canEditDeal(ctx.role, ctx.memberId, existing.owner_member_id)) {
      return {
        success: false,
        error: "You can only move deals assigned to you. Ask a Lead or Owner to reassign this deal.",
      };
    }

    if (existing.sales_stage === newStage) {
      return { success: true };
    }

    // Never erase payment or deliverable information during a stage change
    const updatePayload: Record<string, unknown> = {
      sales_stage: newStage,
    };

    // If moving to Won and confirmed amount is still 0, carry over negotiated or quoted amount cleanly
    if (newStage === "won" && Number(existing.amount_confirmed) === 0) {
      updatePayload.amount_confirmed =
        Number(existing.amount_negotiated) || Number(existing.amount_quoted) || 0;
    }

    const { error: updateErr } = await ctx.supabase
      .from("deals")
      .update(updatePayload)
      .eq("id", dealId)
      .eq("workspace_id", workspaceId);

    if (updateErr) {
      return { success: false, error: updateErr.message };
    }

    await ctx.supabase.from("activities").insert({
      workspace_id: workspaceId,
      deal_id: dealId,
      company_id: existing.company_id,
      contact_id: existing.primary_contact_id,
      created_by: ctx.userId,
      activity_type: "status_change",
      summary: `Moved stage from "${stageLabel(existing.sales_stage as SalesStage)}" to "${stageLabel(newStage)}".`,
      metadata: {
        from_stage: existing.sales_stage,
        to_stage: newStage,
      },
    });

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "deal_stage_changed",
      entity_type: "deal",
      entity_id: dealId,
      old_values: { sales_stage: existing.sales_stage },
      new_values: { sales_stage: newStage },
    });

    revalidatePath(`/workspaces/${workspaceId}/pipeline`);
    revalidatePath(`/workspaces/${workspaceId}/deals/${dealId}`);
    revalidatePath(`/workspaces/${workspaceId}/overview`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to update stage" };
  }
}

export async function updateDealAction(
  workspaceId: string,
  dealId: string,
  rawValues: Record<string, unknown>
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);

    const { data: existing } = await ctx.supabase
      .from("deals")
      .select("id, company_id, owner_member_id, sales_stage, amount_confirmed")
      .eq("id", dealId)
      .eq("workspace_id", workspaceId)
      .single();

    if (!existing) {
      return { success: false, error: "Deal not found" };
    }

    if (!canEditDeal(ctx.role, ctx.memberId, existing.owner_member_id)) {
      return { success: false, error: "You only have permission to edit your assigned deals" };
    }

    const parsed = dealSchema.safeParse(rawValues);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || "Invalid deal data" };
    }

    const v = parsed.data;
    const nextOwner = ctx.role === "member" ? existing.owner_member_id : v.owner_member_id || null;

    const { error } = await ctx.supabase
      .from("deals")
      .update({
        company_id: v.company_id,
        primary_contact_id: v.primary_contact_id || null,
        owner_member_id: nextOwner,
        package_id: v.package_id || null,
        custom_package_name: v.custom_package_name || null,
        sales_stage: v.sales_stage,
        amount_quoted: v.amount_quoted,
        amount_negotiated: v.amount_negotiated,
        amount_confirmed: v.amount_confirmed,
        priority: v.priority,
        next_followup_date: v.next_followup_date || null,
        next_action: v.next_action || null,
        expected_close_date: v.expected_close_date || null,
        loss_reason: v.loss_reason || null,
        notes: v.notes || null,
      })
      .eq("id", dealId)
      .eq("workspace_id", workspaceId);

    if (error) {
      return { success: false, error: error.message };
    }

    if (existing.sales_stage !== v.sales_stage) {
      await ctx.supabase.from("activities").insert({
        workspace_id: workspaceId,
        deal_id: dealId,
        company_id: v.company_id,
        contact_id: v.primary_contact_id || null,
        created_by: ctx.userId,
        activity_type: "status_change",
        summary: `Changed stage from "${stageLabel(existing.sales_stage as SalesStage)}" to "${stageLabel(v.sales_stage)}".`,
        metadata: { from_stage: existing.sales_stage, to_stage: v.sales_stage },
      });
    }

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "deal_updated",
      entity_type: "deal",
      entity_id: dealId,
      old_values: { sales_stage: existing.sales_stage, amount_confirmed: existing.amount_confirmed },
      new_values: { sales_stage: v.sales_stage, amount_confirmed: v.amount_confirmed },
    });

    revalidatePath(`/workspaces/${workspaceId}/pipeline`);
    revalidatePath(`/workspaces/${workspaceId}/deals/${dealId}`);
    revalidatePath(`/workspaces/${workspaceId}/overview`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to update deal" };
  }
}

export async function deleteDealAction(
  workspaceId: string,
  dealId: string
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canDeleteRecords(ctx.role)) {
      return { success: false, error: "Only owners and leads can delete deals" };
    }

    const { error } = await ctx.supabase
      .from("deals")
      .delete()
      .eq("id", dealId)
      .eq("workspace_id", workspaceId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/workspaces/${workspaceId}/pipeline`);
    revalidatePath(`/workspaces/${workspaceId}/overview`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to delete deal" };
  }
}
