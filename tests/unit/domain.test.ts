import { describe, expect, it } from "vitest";
import {
  calculateFinancialOverview,
  calculateFulfilmentPercentage,
  calculatePipelineOverview,
  calculateTeamPerformance,
} from "@/lib/domain/financials";
import {
  detectDuplicateCompany,
  extractDomain,
  normalizeCompanyName,
} from "@/lib/domain/normalization";
import {
  canChangeRoles,
  canCreateRecords,
  canDeleteRecords,
  canEditDeal,
  canInviteRole,
  canManageWorkspace,
  isReadOnly,
} from "@/lib/auth/permissions";
import {
  classifyFollowUpBucket,
  evaluateDealIntelligence,
} from "@/lib/domain/followup-rules";
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  interpolateTemplate,
} from "@/lib/domain/templates";
import type { Deal, Member } from "@/types/database";

describe("Financial & Pipeline Calculations", () => {
  it("computes confirmed value, cash received, outstanding balance, and target completion from real records", () => {
    const deals = [
      { sales_stage: "won" as const, amount_quoted: 600000, amount_negotiated: 550000, amount_confirmed: 550000 },
      { sales_stage: "won" as const, amount_quoted: 200000, amount_negotiated: 200000, amount_confirmed: 200000 },
      { sales_stage: "negotiating" as const, amount_quoted: 300000, amount_negotiated: 250000, amount_confirmed: 0 },
      { sales_stage: "lost" as const, amount_quoted: 100000, amount_negotiated: 80000, amount_confirmed: 0 },
    ];
    const payments = [
      { amount: 300000, status: "confirmed" as const },
      { amount: 150000, status: "confirmed" as const },
      { amount: 100000, status: "pending" as const },
      { amount: 50000, status: "failed" as const },
    ];

    const fin = calculateFinancialOverview(1500000, deals, payments);
    expect(fin.totalQuoted).toBe(1100000); // excludes lost
    expect(fin.totalNegotiated).toBe(1000000); // excludes lost
    expect(fin.totalConfirmed).toBe(750000);
    expect(fin.amountReceived).toBe(450000); // confirmed payments only
    expect(fin.outstandingAmount).toBe(300000);
    expect(fin.targetCompletionPct).toBe(50);
  });

  it("handles zero target safely without NaN", () => {
    const fin = calculateFinancialOverview(0, [], []);
    expect(fin.targetCompletionPct).toBe(0);
    expect(fin.outstandingAmount).toBe(0);
  });

  it("calculates pipeline counts and conversion rate", () => {
    const pipe = calculatePipelineOverview([
      { sales_stage: "prospect" },
      { sales_stage: "researching" },
      { sales_stage: "contacted" },
      { sales_stage: "negotiating" },
      { sales_stage: "won" },
      { sales_stage: "lost" },
    ]);
    expect(pipe.prospects).toBe(2);
    expect(pipe.contacted).toBe(4);
    expect(pipe.activeNegotiations).toBe(1);
    expect(pipe.won).toBe(1);
    expect(pipe.lost).toBe(1);
    expect(pipe.conversionRatePct).toBe(25);
  });

  it("computes sponsor-level deliverable fulfilment percentage", () => {
    const res = calculateFulfilmentPercentage([
      { status: "completed" },
      { status: "completed" },
      { status: "completed" },
      { status: "in_progress" },
      { status: "blocked" },
    ]);
    expect(res).toEqual({ completed: 3, total: 5, percentage: 60 });
  });

  it("computes team performance excluding viewers and ranking by confirmed value", () => {
    const members: Member[] = [
      {
        id: "m1",
        user_id: "u1",
        workspace_id: "w1",
        role: "owner",
        joined_at: "2026-01-01",
        profile: { id: "u1", email: "a@test.com", full_name: "Aarav", avatar_url: null, created_at: "", updated_at: "" },
      },
      {
        id: "m2",
        user_id: "u2",
        workspace_id: "w1",
        role: "member",
        joined_at: "2026-01-01",
        profile: { id: "u2", email: "b@test.com", full_name: "Rohan", avatar_url: null, created_at: "", updated_at: "" },
      },
      {
        id: "m3",
        user_id: "u3",
        workspace_id: "w1",
        role: "viewer",
        joined_at: "2026-01-01",
        profile: { id: "u3", email: "v@test.com", full_name: "Prof Iyer", avatar_url: null, created_at: "", updated_at: "" },
      },
    ];
    const perf = calculateTeamPerformance(
      members,
      [
        { owner_member_id: "m1", sales_stage: "won", amount_confirmed: 500000 },
        { owner_member_id: "m2", sales_stage: "won", amount_confirmed: 100000 },
        { owner_member_id: "m2", sales_stage: "contacted", amount_confirmed: 0 },
      ],
      [
        { created_by: "u1", activity_type: "call" },
        { created_by: "u1", activity_type: "status_change" }, // excluded from follow-ups completed
        { created_by: "u2", activity_type: "email" },
        { created_by: "u2", activity_type: "whatsapp" },
      ]
    );
    expect(perf).toHaveLength(2);
    expect(perf[0].name).toBe("Aarav");
    expect(perf[0].confirmedValue).toBe(500000);
    expect(perf[0].followupsCompleted).toBe(1);
    expect(perf[1].dealsAssigned).toBe(2);
    expect(perf[1].followupsCompleted).toBe(2);
  });
});

describe("Company Normalization & Duplicate Detection", () => {
  it("normalizes company legal suffixes and punctuation consistently", () => {
    expect(normalizeCompanyName("PayGrid Technologies Pvt. Ltd.")).toBe("paygrid technologies");
    expect(normalizeCompanyName("PayGrid Technologies Private Limited")).toBe("paygrid technologies");
    expect(normalizeCompanyName("  Acme Corp. ")).toBe("acme");
  });

  it("extracts bare lowercase domains from websites", () => {
    expect(extractDomain("https://www.PayGrid.in/sponsorships?ref=1")).toBe("paygrid.in");
    expect(extractDomain("http://cloudnova.io/")).toBe("cloudnova.io");
    expect(extractDomain("invalid")).toBeNull();
  });

  it("detects duplicates by normalized name, domain, and existing contact email", () => {
    const existing = [
      {
        id: "c1",
        name: "PayGrid Technologies Pvt Ltd",
        normalized_name: "paygrid technologies",
        domain: "paygrid.in",
        contactEmails: ["neha@paygrid.in"],
      },
    ];

    expect(
      detectDuplicateCompany({ name: "PayGrid Technologies Limited" }, existing)?.reason
    ).toBe("normalized_name");
    expect(
      detectDuplicateCompany({ name: "Different Name", website: "https://www.paygrid.in" }, existing)?.reason
    ).toBe("domain");
    expect(
      detectDuplicateCompany({ name: "Other Brand", contactEmail: "NEHA@paygrid.in" }, existing)?.reason
    ).toBe("contact_email");
    expect(
      detectDuplicateCompany({ name: "Brand New Co", website: "https://brandnew.io" }, existing)
    ).toBeNull();
  });
});

describe("Role-Based Access Control (RBAC)", () => {
  it("enforces Viewer read-only restrictions", () => {
    expect(isReadOnly("viewer")).toBe(true);
    expect(canCreateRecords("viewer")).toBe(false);
    expect(canDeleteRecords("viewer")).toBe(false);
    expect(canEditDeal("viewer", "m-viewer", "m-viewer")).toBe(false);
  });

  it("scopes Team Member edits strictly to assigned deals", () => {
    expect(canCreateRecords("member")).toBe(true);
    expect(canDeleteRecords("member")).toBe(false);
    expect(canEditDeal("member", "m1", "m1")).toBe(true);
    expect(canEditDeal("member", "m1", "m2")).toBe(false);
    expect(canManageWorkspace("member")).toBe(false);
  });

  it("grants Lead workspace record management without Owner role escalation", () => {
    expect(canEditDeal("lead", "m-lead", "m-other")).toBe(true);
    expect(canDeleteRecords("lead")).toBe(true);
    expect(canInviteRole("lead", "member")).toBe(true);
    expect(canInviteRole("lead", "viewer")).toBe(true);
    expect(canInviteRole("lead", "owner")).toBe(false);
    expect(canChangeRoles("lead")).toBe(false);
    expect(canChangeRoles("owner")).toBe(true);
  });
});

describe("Follow-Up Intelligence & Communication Templates", () => {
  it("flags overdue high-value deals, 7+ day idle deals, and repeated unanswered outreach", () => {
    const today = new Date("2026-03-15T12:00:00Z");
    const deal = {
      id: "d1",
      workspace_id: "w1",
      company_id: "c1",
      primary_contact_id: null,
      owner_member_id: "m1",
      package_id: null,
      custom_package_name: null,
      sales_stage: "negotiating",
      stage_order: 1,
      amount_quoted: 300000,
      amount_negotiated: 250000,
      amount_confirmed: 0,
      payment_status: "unpaid",
      next_followup_date: "2026-03-10",
      next_action: null,
      priority: "urgent",
      expected_close_date: null,
      loss_reason: null,
      last_activity_at: "2026-03-01T10:00:00Z",
      unanswered_outreach_count: 3,
      notes: null,
      created_by: null,
      created_at: "2026-02-20T10:00:00Z",
      updated_at: "2026-03-01T10:00:00Z",
    } as Deal;

    expect(classifyFollowUpBucket(deal, today)).toBe("overdue");
    const alerts = evaluateDealIntelligence(deal, 150000, today);
    const codes = alerts.map((a) => a.code);
    expect(codes).toContain("idle_7_days");
    expect(codes).toContain("high_value_overdue");
    expect(codes).toContain("repeated_unanswered");
  });

  it("interpolates email variables and builds mailto / WhatsApp links cleanly", () => {
    const rendered = interpolateTemplate("Hi {{contact_name}} from {{company}} for {{event_name}}", {
      contact_name: "Neha",
      company: "PayGrid",
      event_name: "AetherFest 2026",
    });
    expect(rendered).toBe("Hi Neha from PayGrid for AetherFest 2026");

    const mailto = buildMailtoUrl("neha@paygrid.in", "Proposal", "Hello team");
    expect(mailto).toContain("mailto:neha%40paygrid.in?");
    expect(mailto).toContain("subject=Proposal");

    expect(buildWhatsAppUrl("+91 98201 11001", "Hi")).toBe("https://wa.me/919820111001?text=Hi");
  });
});
