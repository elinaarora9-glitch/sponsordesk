import { NextResponse } from "next/server";
import Papa from "papaparse";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_ENTITIES = new Set([
  "companies",
  "contacts",
  "deals",
  "payments",
  "deliverables",
  "activities",
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ workspaceId: string; entity: string }> }
) {
  const { workspaceId, entity } = await context.params;

  if (!ALLOWED_ENTITIES.has(entity)) {
    return NextResponse.json({ error: "Unsupported export entity" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: membership } = await supabase
    .from("members")
    .select("id, role, workspace:workspaces(organization_id, name)")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .single();

  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const wsInfo = membership.workspace as unknown as { organization_id: string; name: string };
  let rows: Record<string, unknown>[] = [];

  if (entity === "companies") {
    const { data } = await supabase
      .from("companies")
      .select("name, industry, website, domain, city, country, company_size, source, tags, notes, created_at")
      .eq("organization_id", wsInfo.organization_id)
      .order("name");
    rows = (data || []).map((c) => ({
      ...c,
      tags: Array.isArray(c.tags) ? c.tags.join("; ") : "",
    }));
  } else if (entity === "contacts") {
    const { data } = await supabase
      .from("contacts")
      .select("name, designation, department, email, phone, linkedin_url, source, verification_status, last_contacted_at, company:companies(name)")
      .eq("organization_id", wsInfo.organization_id)
      .order("name");
    rows = (data || []).map((c: Record<string, unknown>) => ({
      company: (c.company as { name?: string } | null)?.name || "",
      name: c.name,
      designation: c.designation || "",
      department: c.department || "",
      email: c.email || "",
      phone: c.phone || "",
      linkedin_url: c.linkedin_url || "",
      source: c.source || "",
      verification_status: c.verification_status,
      last_contacted_at: c.last_contacted_at || "",
    }));
  } else if (entity === "deals") {
    const { data } = await supabase
      .from("deals")
      .select(
        "sales_stage, priority, amount_quoted, amount_negotiated, amount_confirmed, payment_status, next_followup_date, next_action, expected_close_date, loss_reason, company:companies(name, industry), primary_contact:contacts(name, email), package:packages(name)"
      )
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });
    rows = (data || []).map((d: Record<string, unknown>) => ({
      company: (d.company as { name?: string } | null)?.name || "",
      industry: (d.company as { industry?: string } | null)?.industry || "",
      primary_contact: (d.primary_contact as { name?: string } | null)?.name || "",
      contact_email: (d.primary_contact as { email?: string } | null)?.email || "",
      package: (d.package as { name?: string } | null)?.name || "",
      sales_stage: d.sales_stage,
      priority: d.priority,
      amount_quoted: d.amount_quoted,
      amount_negotiated: d.amount_negotiated,
      amount_confirmed: d.amount_confirmed,
      payment_status: d.payment_status,
      next_followup_date: d.next_followup_date || "",
      next_action: d.next_action || "",
      expected_close_date: d.expected_close_date || "",
      loss_reason: d.loss_reason || "",
    }));
  } else if (entity === "payments") {
    const { data } = await supabase
      .from("payments")
      .select("amount, payment_date, payment_method, reference_number, status, notes, deal:deals(company:companies(name))")
      .eq("workspace_id", workspaceId)
      .order("payment_date", { ascending: false });
    rows = (data || []).map((p: Record<string, unknown>) => ({
      company: ((p.deal as { company?: { name?: string } } | null)?.company?.name) || "",
      amount: p.amount,
      payment_date: p.payment_date,
      payment_method: p.payment_method,
      reference_number: p.reference_number || "",
      status: p.status,
      notes: p.notes || "",
    }));
  } else if (entity === "deliverables") {
    const { data } = await supabase
      .from("deal_deliverables")
      .select("title, description, category, quantity, status, due_date, completed_at, proof_url, deal:deals(company:companies(name))")
      .eq("workspace_id", workspaceId)
      .order("due_date", { ascending: true });
    rows = (data || []).map((del: Record<string, unknown>) => ({
      sponsor: ((del.deal as { company?: { name?: string } } | null)?.company?.name) || "",
      title: del.title,
      category: del.category,
      quantity: del.quantity,
      status: del.status,
      due_date: del.due_date || "",
      completed_at: del.completed_at || "",
      proof_url: del.proof_url || "",
      description: del.description || "",
    }));
  } else if (entity === "activities") {
    const { data } = await supabase
      .from("activities")
      .select("activity_type, summary, activity_date, next_followup_date, sponsor_responded, company:companies(name), contact:contacts(name)")
      .eq("workspace_id", workspaceId)
      .order("activity_date", { ascending: false });
    rows = (data || []).map((a: Record<string, unknown>) => ({
      activity_date: a.activity_date,
      activity_type: a.activity_type,
      company: (a.company as { name?: string } | null)?.name || "",
      contact: (a.contact as { name?: string } | null)?.name || "",
      summary: a.summary,
      next_followup_date: a.next_followup_date || "",
      sponsor_responded: a.sponsor_responded ?? "",
    }));
  }

  const csv = Papa.unparse(rows);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeName = `sponsordesk-${entity}-${dateStamp}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "Cache-Control": "no-store",
    },
  });
}
