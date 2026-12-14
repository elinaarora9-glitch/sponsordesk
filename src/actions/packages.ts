"use server";

import { revalidatePath } from "next/cache";
import { getActionWorkspaceContext } from "@/lib/supabase/workspace-guard";
import { canManagePackages } from "@/lib/auth/permissions";
import { packageSchema } from "@/lib/validations/schemas";
import { computeReorderSwap, getNextSortOrder } from "@/lib/domain/packages";
import type { ActionResult } from "@/actions/auth";

const MANAGE_PACKAGES_DENIED_ERROR =
  "Only workspace owners and sponsorship leads can manage sponsorship packages";

function revalidatePackagePaths(workspaceId: string) {
  revalidatePath(`/workspaces/${workspaceId}/packages`);
  revalidatePath(`/workspaces/${workspaceId}/pipeline`);
}

export async function createPackageAction(
  workspaceId: string,
  rawValues: Record<string, unknown>
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canManagePackages(ctx.role)) {
      return { success: false, error: MANAGE_PACKAGES_DENIED_ERROR };
    }

    const parsed = packageSchema.safeParse(rawValues);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid package data",
      };
    }

    const v = parsed.data;

    const { data: existingPackages } = await ctx.supabase
      .from("packages")
      .select("sort_order")
      .eq("workspace_id", workspaceId);

    const nextSortOrder = getNextSortOrder(
      (existingPackages as { sort_order: number }[]) || []
    );

    const { data: pkg, error } = await ctx.supabase
      .from("packages")
      .insert({
        workspace_id: workspaceId,
        name: v.name,
        tier: v.tier,
        price: v.price,
        description: v.description || null,
        custom_benefits: v.custom_benefits || [],
        is_active: v.is_active ?? true,
        sort_order: nextSortOrder,
      })
      .select("id")
      .single();

    if (error || !pkg) {
      return { success: false, error: error?.message || "Failed to create package" };
    }

    const deliverables = v.deliverables || [];
    if (deliverables.length > 0) {
      const deliverableRows = deliverables.map((d) => ({
        package_id: pkg.id,
        title: d.title,
        category: d.category,
        quantity: d.quantity,
        description: d.description || null,
        due_offset_days: d.due_offset_days ?? -7,
      }));

      const { error: delivError } = await ctx.supabase
        .from("package_deliverables")
        .insert(deliverableRows);

      if (delivError) {
        // Roll back the created package if deliverable templates fail to insert
        await ctx.supabase
          .from("packages")
          .delete()
          .eq("id", pkg.id)
          .eq("workspace_id", workspaceId);
        return {
          success: false,
          error: delivError.message || "Failed to save package deliverable templates",
        };
      }
    }

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "package_created",
      entity_type: "package",
      entity_id: pkg.id,
      new_values: {
        name: v.name,
        tier: v.tier,
        price: v.price,
        is_active: v.is_active ?? true,
        deliverables_count: deliverables.length,
      },
    });

    revalidatePackagePaths(workspaceId);
    return { success: true, data: { id: pkg.id } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create package",
    };
  }
}

export async function updatePackageAction(
  workspaceId: string,
  packageId: string,
  rawValues: Record<string, unknown>
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canManagePackages(ctx.role)) {
      return { success: false, error: MANAGE_PACKAGES_DENIED_ERROR };
    }

    const parsed = packageSchema.safeParse(rawValues);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid package data",
      };
    }

    const { data: existing, error: fetchErr } = await ctx.supabase
      .from("packages")
      .select("id, name, tier, price, is_active")
      .eq("id", packageId)
      .eq("workspace_id", workspaceId)
      .single();

    if (fetchErr || !existing) {
      return { success: false, error: "Package not found in this workspace" };
    }

    const v = parsed.data;

    const { error: updateErr } = await ctx.supabase
      .from("packages")
      .update({
        name: v.name,
        tier: v.tier,
        price: v.price,
        description: v.description || null,
        custom_benefits: v.custom_benefits || [],
        is_active: v.is_active ?? existing.is_active,
      })
      .eq("id", packageId)
      .eq("workspace_id", workspaceId);

    if (updateErr) {
      return { success: false, error: updateErr.message };
    }

    // Sync package_deliverables while preserving existing IDs where edited
    if (v.deliverables !== undefined) {
      const { data: existingDelivs, error: existingDelivsErr } = await ctx.supabase
        .from("package_deliverables")
        .select("id")
        .eq("package_id", packageId);

      if (existingDelivsErr) {
        return { success: false, error: existingDelivsErr.message };
      }

      const existingIds = new Set(
        ((existingDelivs as { id: string }[]) || []).map((d) => d.id)
      );
      const keptIds = new Set<string>();
      const toInsert: {
        package_id: string;
        title: string;
        category: string;
        quantity: number;
        description: string | null;
        due_offset_days: number;
      }[] = [];

      for (const item of v.deliverables) {
        if (item.id && existingIds.has(item.id)) {
          keptIds.add(item.id);
          const { error: updDelivErr } = await ctx.supabase
            .from("package_deliverables")
            .update({
              title: item.title,
              category: item.category,
              quantity: item.quantity,
              description: item.description || null,
              due_offset_days: item.due_offset_days ?? -7,
            })
            .eq("id", item.id)
            .eq("package_id", packageId);

          if (updDelivErr) {
            return { success: false, error: updDelivErr.message };
          }
        } else {
          toInsert.push({
            package_id: packageId,
            title: item.title,
            category: item.category,
            quantity: item.quantity,
            description: item.description || null,
            due_offset_days: item.due_offset_days ?? -7,
          });
        }
      }

      const idsToDelete = Array.from(existingIds).filter((id) => !keptIds.has(id));
      if (idsToDelete.length > 0) {
        const { error: delDelivErr } = await ctx.supabase
          .from("package_deliverables")
          .delete()
          .eq("package_id", packageId)
          .in("id", idsToDelete);

        if (delDelivErr) {
          return { success: false, error: delDelivErr.message };
        }
      }

      if (toInsert.length > 0) {
        const { error: insDelivErr } = await ctx.supabase
          .from("package_deliverables")
          .insert(toInsert);

        if (insDelivErr) {
          return { success: false, error: insDelivErr.message };
        }
      }
    }

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "package_updated",
      entity_type: "package",
      entity_id: packageId,
      old_values: {
        name: existing.name,
        tier: existing.tier,
        price: existing.price,
        is_active: existing.is_active,
      },
      new_values: {
        name: v.name,
        tier: v.tier,
        price: v.price,
        is_active: v.is_active ?? existing.is_active,
        deliverables_count: v.deliverables?.length,
      },
    });

    revalidatePackagePaths(workspaceId);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update package",
    };
  }
}

export async function togglePackageActiveAction(
  workspaceId: string,
  packageId: string,
  isActive: boolean
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canManagePackages(ctx.role)) {
      return { success: false, error: MANAGE_PACKAGES_DENIED_ERROR };
    }

    const { data: existing, error: fetchErr } = await ctx.supabase
      .from("packages")
      .select("id, name, is_active")
      .eq("id", packageId)
      .eq("workspace_id", workspaceId)
      .single();

    if (fetchErr || !existing) {
      return { success: false, error: "Package not found in this workspace" };
    }

    if (existing.is_active === isActive) {
      return { success: true };
    }

    const { error } = await ctx.supabase
      .from("packages")
      .update({ is_active: isActive })
      .eq("id", packageId)
      .eq("workspace_id", workspaceId);

    if (error) {
      return { success: false, error: error.message };
    }

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "package_visibility_changed",
      entity_type: "package",
      entity_id: packageId,
      old_values: { is_active: existing.is_active },
      new_values: { is_active: isActive },
    });

    revalidatePackagePaths(workspaceId);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to toggle package visibility",
    };
  }
}

export async function reorderPackageAction(
  workspaceId: string,
  packageId: string,
  direction: "up" | "down"
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canManagePackages(ctx.role)) {
      return { success: false, error: MANAGE_PACKAGES_DENIED_ERROR };
    }

    if (direction !== "up" && direction !== "down") {
      return { success: false, error: "Invalid reorder direction" };
    }

    const { data: packages, error: fetchErr } = await ctx.supabase
      .from("packages")
      .select("id, sort_order, name")
      .eq("workspace_id", workspaceId)
      .order("sort_order", { ascending: true });

    if (fetchErr) {
      return { success: false, error: fetchErr.message };
    }

    const swapResult = computeReorderSwap(
      (packages as { id: string; sort_order: number; name: string }[]) || [],
      packageId,
      direction
    );

    if (!swapResult || swapResult.updates.length === 0) {
      return { success: true };
    }

    for (const update of swapResult.updates) {
      const { error: updateErr } = await ctx.supabase
        .from("packages")
        .update({ sort_order: update.sort_order })
        .eq("id", update.id)
        .eq("workspace_id", workspaceId);

      if (updateErr) {
        return { success: false, error: updateErr.message };
      }
    }

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "package_reordered",
      entity_type: "package",
      entity_id: packageId,
      new_values: { direction, updates: swapResult.updates },
    });

    revalidatePackagePaths(workspaceId);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to reorder package",
    };
  }
}

export async function deletePackageAction(
  workspaceId: string,
  packageId: string
): Promise<ActionResult<{ unlinkedDealsCount: number }>> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canManagePackages(ctx.role)) {
      return { success: false, error: MANAGE_PACKAGES_DENIED_ERROR };
    }

    const { data: existing, error: fetchErr } = await ctx.supabase
      .from("packages")
      .select("id, name, tier, price")
      .eq("id", packageId)
      .eq("workspace_id", workspaceId)
      .single();

    if (fetchErr || !existing) {
      return { success: false, error: "Package not found in this workspace" };
    }

    // Check deals referencing this package and preserve readable package name before unlinking
    const { data: linkedDeals } = await ctx.supabase
      .from("deals")
      .select("id, custom_package_name")
      .eq("workspace_id", workspaceId)
      .eq("package_id", packageId);

    const dealsToPreserve = (
      (linkedDeals as { id: string; custom_package_name: string | null }[]) || []
    ).filter((d) => !d.custom_package_name);

    const unlinkedDealsCount = linkedDeals?.length || 0;

    if (dealsToPreserve.length > 0) {
      await ctx.supabase
        .from("deals")
        .update({ custom_package_name: existing.name })
        .eq("workspace_id", workspaceId)
        .in(
          "id",
          dealsToPreserve.map((d) => d.id)
        );
    }

    const { error: deleteErr } = await ctx.supabase
      .from("packages")
      .delete()
      .eq("id", packageId)
      .eq("workspace_id", workspaceId);

    if (deleteErr) {
      if (deleteErr.code === "23503") {
        return {
          success: false,
          error:
            "Cannot delete this package because active records still reference it. Hide the package instead to preserve existing references.",
        };
      }
      return { success: false, error: deleteErr.message };
    }

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "package_deleted",
      entity_type: "package",
      entity_id: packageId,
      old_values: {
        name: existing.name,
        tier: existing.tier,
        price: existing.price,
        unlinked_deals_count: unlinkedDealsCount,
      },
    });

    revalidatePackagePaths(workspaceId);
    return { success: true, data: { unlinkedDealsCount } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete package",
    };
  }
}
