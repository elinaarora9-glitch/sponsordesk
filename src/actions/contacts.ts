"use server";

import { revalidatePath } from "next/cache";
import { getActionWorkspaceContext } from "@/lib/supabase/workspace-guard";
import { canCreateRecords, canDeleteRecords } from "@/lib/auth/permissions";
import { contactSchema } from "@/lib/validations/schemas";
import type { ActionResult } from "@/actions/auth";

export async function createContactAction(
  workspaceId: string,
  rawValues: Record<string, unknown>
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canCreateRecords(ctx.role)) {
      return { success: false, error: "Viewers cannot add contacts" };
    }

    const parsed = contactSchema.safeParse(rawValues);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || "Invalid contact data" };
    }

    const v = parsed.data;
    const { data: contact, error } = await ctx.supabase
      .from("contacts")
      .insert({
        organization_id: ctx.organizationId,
        company_id: v.company_id,
        name: v.name,
        designation: v.designation || null,
        department: v.department || null,
        email: v.email || null,
        phone: v.phone || null,
        linkedin_url: v.linkedin_url || null,
        source: v.source || null,
        verification_status: v.verification_status,
        last_verified_at: v.verification_status === "verified" ? new Date().toISOString() : null,
        notes: v.notes || null,
        created_by: ctx.userId,
      })
      .select("id")
      .single();

    if (error || !contact) {
      return { success: false, error: error?.message || "Failed to add contact" };
    }

    revalidatePath(`/workspaces/${workspaceId}/contacts`);
    revalidatePath(`/workspaces/${workspaceId}/companies/${v.company_id}`);
    return { success: true, data: { id: contact.id } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to add contact" };
  }
}

export async function updateContactAction(
  workspaceId: string,
  contactId: string,
  rawValues: Record<string, unknown>
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canCreateRecords(ctx.role)) {
      return { success: false, error: "Viewers cannot update contacts" };
    }

    const parsed = contactSchema.safeParse(rawValues);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || "Invalid contact data" };
    }

    const v = parsed.data;
    const { error } = await ctx.supabase
      .from("contacts")
      .update({
        company_id: v.company_id,
        name: v.name,
        designation: v.designation || null,
        department: v.department || null,
        email: v.email || null,
        phone: v.phone || null,
        linkedin_url: v.linkedin_url || null,
        source: v.source || null,
        verification_status: v.verification_status,
        last_verified_at: v.verification_status === "verified" ? new Date().toISOString() : null,
        notes: v.notes || null,
      })
      .eq("id", contactId)
      .eq("organization_id", ctx.organizationId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/workspaces/${workspaceId}/contacts`);
    revalidatePath(`/workspaces/${workspaceId}/companies/${v.company_id}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to update contact" };
  }
}

export async function deleteContactAction(
  workspaceId: string,
  contactId: string,
  companyId?: string
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canDeleteRecords(ctx.role)) {
      return { success: false, error: "Only owners and leads can delete contacts" };
    }

    const { error } = await ctx.supabase
      .from("contacts")
      .delete()
      .eq("id", contactId)
      .eq("organization_id", ctx.organizationId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/workspaces/${workspaceId}/contacts`);
    if (companyId) revalidatePath(`/workspaces/${workspaceId}/companies/${companyId}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to delete contact" };
  }
}
