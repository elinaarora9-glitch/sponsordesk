"use server";

import { revalidatePath } from "next/cache";
import { getActionWorkspaceContext } from "@/lib/supabase/workspace-guard";
import { canCreateRecords, canDeleteRecords } from "@/lib/auth/permissions";
import { companySchema } from "@/lib/validations/schemas";
import { extractDomain, normalizeCompanyName } from "@/lib/domain/normalization";
import type { ActionResult } from "@/actions/auth";

export async function createCompanyAction(
  workspaceId: string,
  rawValues: Record<string, unknown>
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canCreateRecords(ctx.role)) {
      return { success: false, error: "Viewers cannot add companies" };
    }

    const parsed = companySchema.safeParse(rawValues);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || "Invalid company data" };
    }

    const v = parsed.data;
    const normalizedName = normalizeCompanyName(v.name);
    const domain = extractDomain(v.website);

    // Check duplicate within organization before insert
    const { data: existing } = await ctx.supabase
      .from("companies")
      .select("id, name")
      .eq("organization_id", ctx.organizationId)
      .eq("normalized_name", normalizedName)
      .maybeSingle();

    if (existing) {
      return {
        success: false,
        error: `A company matching "${existing.name}" already exists in your organization. Reuse it instead of creating a duplicate.`,
      };
    }

    const { data: company, error } = await ctx.supabase
      .from("companies")
      .insert({
        organization_id: ctx.organizationId,
        name: v.name,
        normalized_name: normalizedName,
        industry: v.industry || null,
        website: v.website || null,
        domain,
        city: v.city || null,
        country: v.country || "India",
        company_size: v.company_size || null,
        source: v.source || null,
        tags: v.tags || [],
        notes: v.notes || null,
        created_by: ctx.userId,
      })
      .select("id")
      .single();

    if (error || !company) {
      return { success: false, error: error?.message || "Failed to create company" };
    }

    await ctx.supabase.from("workspace_companies").upsert(
      {
        workspace_id: workspaceId,
        company_id: company.id,
        owner_member_id: ctx.memberId,
      },
      { onConflict: "workspace_id,company_id" }
    );

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "company_created",
      entity_type: "company",
      entity_id: company.id,
      new_values: { name: v.name, industry: v.industry, domain },
    });

    revalidatePath(`/workspaces/${workspaceId}/companies`);
    revalidatePath(`/workspaces/${workspaceId}/pipeline`);
    return { success: true, data: { id: company.id } };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Unexpected error" };
  }
}

export async function updateCompanyAction(
  workspaceId: string,
  companyId: string,
  rawValues: Record<string, unknown>
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canCreateRecords(ctx.role)) {
      return { success: false, error: "Viewers cannot edit companies" };
    }

    const parsed = companySchema.safeParse(rawValues);
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || "Invalid company data" };
    }

    const v = parsed.data;
    const { error } = await ctx.supabase
      .from("companies")
      .update({
        name: v.name,
        normalized_name: normalizeCompanyName(v.name),
        industry: v.industry || null,
        website: v.website || null,
        domain: extractDomain(v.website),
        city: v.city || null,
        country: v.country || null,
        company_size: v.company_size || null,
        source: v.source || null,
        tags: v.tags || [],
        notes: v.notes || null,
      })
      .eq("id", companyId)
      .eq("organization_id", ctx.organizationId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/workspaces/${workspaceId}/companies`);
    revalidatePath(`/workspaces/${workspaceId}/companies/${companyId}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to update company" };
  }
}

export async function deleteCompanyAction(
  workspaceId: string,
  companyId: string
): Promise<ActionResult> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canDeleteRecords(ctx.role)) {
      return { success: false, error: "Only owners and leads can delete companies" };
    }

    const { error } = await ctx.supabase
      .from("companies")
      .delete()
      .eq("id", companyId)
      .eq("organization_id", ctx.organizationId);

    if (error) {
      if (error.code === "23503") {
        return {
          success: false,
          error: "Cannot delete this company because it is linked to one or more sponsorship deals.",
        };
      }
      return { success: false, error: error.message };
    }

    revalidatePath(`/workspaces/${workspaceId}/companies`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to delete company" };
  }
}

export interface CsvImportRowPayload {
  companyName: string;
  industry?: string;
  website?: string;
  city?: string;
  country?: string;
  source?: string;
  notes?: string;
  contactName?: string;
  contactDesignation?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactLinkedin?: string;
  duplicateResolution?: "skip" | "reuse_company";
  matchedCompanyId?: string;
}

export interface CsvImportSummary {
  companiesCreated: number;
  companiesReused: number;
  contactsCreated: number;
  skipped: number;
  errors: { row: number; companyName: string; reason: string }[];
}

export async function importCompaniesCsvAction(
  workspaceId: string,
  rows: CsvImportRowPayload[]
): Promise<ActionResult<CsvImportSummary>> {
  try {
    const ctx = await getActionWorkspaceContext(workspaceId);
    if (!canCreateRecords(ctx.role)) {
      return { success: false, error: "Viewers cannot import records" };
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      return { success: false, error: "No rows provided for import" };
    }

    if (rows.length > 500) {
      return { success: false, error: "Please import at most 500 rows per batch" };
    }

    const summary: CsvImportSummary = {
      companiesCreated: 0,
      companiesReused: 0,
      contactsCreated: 0,
      skipped: 0,
      errors: [],
    };

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 1;

      if (!row.companyName || !row.companyName.trim()) {
        summary.errors.push({ row: rowNum, companyName: "(blank)", reason: "Company name is required" });
        continue;
      }

      if (row.duplicateResolution === "skip") {
        summary.skipped += 1;
        continue;
      }

      let targetCompanyId: string | null = null;

      if (row.duplicateResolution === "reuse_company" && row.matchedCompanyId) {
        targetCompanyId = row.matchedCompanyId;
        summary.companiesReused += 1;
      } else {
        const normalizedName = normalizeCompanyName(row.companyName);
        const domain = extractDomain(row.website);

        // Guard against duplicate inside the same CSV file or concurrent insert (never silently overwrite)
        const { data: existing } = await ctx.supabase
          .from("companies")
          .select("id")
          .eq("organization_id", ctx.organizationId)
          .eq("normalized_name", normalizedName)
          .maybeSingle();

        if (existing) {
          targetCompanyId = existing.id;
          summary.companiesReused += 1;
        } else {
          const { data: created, error: createErr } = await ctx.supabase
            .from("companies")
            .insert({
              organization_id: ctx.organizationId,
              name: row.companyName.trim(),
              normalized_name: normalizedName,
              industry: row.industry?.trim() || null,
              website: row.website?.trim() || null,
              domain,
              city: row.city?.trim() || null,
              country: row.country?.trim() || "India",
              source: row.source?.trim() || "CSV Import",
              notes: row.notes?.trim() || null,
              created_by: ctx.userId,
            })
            .select("id")
            .single();

          if (createErr || !created) {
            summary.errors.push({
              row: rowNum,
              companyName: row.companyName,
              reason: createErr?.message || "Insert failed",
            });
            continue;
          }
          targetCompanyId = created.id;
          summary.companiesCreated += 1;
        }
      }

      if (targetCompanyId) {
        await ctx.supabase.from("workspace_companies").upsert(
          {
            workspace_id: workspaceId,
            company_id: targetCompanyId,
            owner_member_id: ctx.memberId,
          },
          { onConflict: "workspace_id,company_id" }
        );

        // Optionally create contact if name or email provided
        if (row.contactName?.trim()) {
          const emailClean = row.contactEmail?.trim().toLowerCase() || null;
          let contactExists = false;

          if (emailClean) {
            const { data: existingContact } = await ctx.supabase
              .from("contacts")
              .select("id")
              .eq("organization_id", ctx.organizationId)
              .ilike("email", emailClean)
              .maybeSingle();
            contactExists = Boolean(existingContact);
          }

          if (!contactExists) {
            const { error: contactErr } = await ctx.supabase.from("contacts").insert({
              organization_id: ctx.organizationId,
              company_id: targetCompanyId,
              name: row.contactName.trim(),
              designation: row.contactDesignation?.trim() || null,
              email: emailClean,
              phone: row.contactPhone?.trim() || null,
              linkedin_url:
                row.contactLinkedin?.trim() && /^https?:\/\//i.test(row.contactLinkedin.trim())
                  ? row.contactLinkedin.trim()
                  : null,
              source: "CSV Import",
              verification_status: "unverified",
              created_by: ctx.userId,
            });
            if (!contactErr) {
              summary.contactsCreated += 1;
            }
          }
        }
      }
    }

    await ctx.supabase.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_id: ctx.userId,
      action: "csv_import_completed",
      entity_type: "company",
      entity_id: workspaceId,
      new_values: summary,
    });

    revalidatePath(`/workspaces/${workspaceId}/companies`);
    revalidatePath(`/workspaces/${workspaceId}/contacts`);
    return { success: true, data: summary };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "CSV import failed" };
  }
}
