import type { Deal, Member, Payment, Activity } from "@/types/database";

export interface FinancialOverview {
  targetAmount: number;
  totalQuoted: number;
  totalNegotiated: number;
  totalConfirmed: number;
  amountReceived: number;
  outstandingAmount: number;
  targetCompletionPct: number;
}

export interface PipelineOverview {
  totalDeals: number;
  prospects: number;
  contacted: number;
  activeNegotiations: number;
  won: number;
  lost: number;
  conversionRatePct: number;
}

export interface MemberPerformanceRow {
  memberId: string;
  userId: string;
  name: string;
  role: string;
  dealsAssigned: number;
  dealsWon: number;
  confirmedValue: number;
  followupsCompleted: number;
}

export function calculateFinancialOverview(
  targetAmount: number,
  deals: Pick<Deal, "sales_stage" | "amount_quoted" | "amount_negotiated" | "amount_confirmed">[],
  payments: Pick<Payment, "amount" | "status">[]
): FinancialOverview {
  const safeTarget = Number(targetAmount) || 0;
  let totalQuoted = 0;
  let totalNegotiated = 0;
  let totalConfirmed = 0;

  for (const deal of deals) {
    if (deal.sales_stage !== "lost") {
      totalQuoted += Number(deal.amount_quoted) || 0;
      totalNegotiated += Number(deal.amount_negotiated) || 0;
    }
    if (deal.sales_stage === "won") {
      totalConfirmed += Number(deal.amount_confirmed) || 0;
    }
  }

  const amountReceived = payments
    .filter((p) => p.status === "confirmed")
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const outstandingAmount = Math.max(0, totalConfirmed - amountReceived);
  const targetCompletionPct =
    safeTarget > 0 ? Math.min(100, Math.round((totalConfirmed / safeTarget) * 1000) / 10) : 0;

  return {
    targetAmount: safeTarget,
    totalQuoted,
    totalNegotiated,
    totalConfirmed,
    amountReceived,
    outstandingAmount,
    targetCompletionPct,
  };
}

export function calculatePipelineOverview(
  deals: Pick<Deal, "sales_stage">[]
): PipelineOverview {
  const totalDeals = deals.length;
  const prospects = deals.filter((d) => d.sales_stage === "prospect" || d.sales_stage === "researching").length;
  const contacted = deals.filter((d) =>
    ["contacted", "replied", "meeting_scheduled", "negotiating", "won", "lost"].includes(d.sales_stage)
  ).length;
  const activeNegotiations = deals.filter((d) =>
    ["meeting_scheduled", "negotiating"].includes(d.sales_stage)
  ).length;
  const won = deals.filter((d) => d.sales_stage === "won").length;
  const lost = deals.filter((d) => d.sales_stage === "lost").length;

  const decidedOrActive = contacted > 0 ? contacted : totalDeals;
  const conversionRatePct =
    decidedOrActive > 0 ? Math.round((won / decidedOrActive) * 1000) / 10 : 0;

  return {
    totalDeals,
    prospects,
    contacted,
    activeNegotiations,
    won,
    lost,
    conversionRatePct,
  };
}

export function calculateTeamPerformance(
  members: Member[],
  deals: Pick<Deal, "owner_member_id" | "sales_stage" | "amount_confirmed">[],
  activities: Pick<Activity, "created_by" | "activity_type">[]
): MemberPerformanceRow[] {
  return members
    .filter((m) => m.role !== "viewer")
    .map((m) => {
      const memberDeals = deals.filter((d) => d.owner_member_id === m.id);
      const wonDeals = memberDeals.filter((d) => d.sales_stage === "won");
      const confirmedValue = wonDeals.reduce((s, d) => s + (Number(d.amount_confirmed) || 0), 0);
      const followupsCompleted = activities.filter(
        (a) =>
          a.created_by === m.user_id &&
          (a.activity_type === "call" ||
            a.activity_type === "email" ||
            a.activity_type === "meeting" ||
            a.activity_type === "whatsapp")
      ).length;

      return {
        memberId: m.id,
        userId: m.user_id,
        name: m.profile?.full_name || m.profile?.email || "Team Member",
        role: m.role,
        dealsAssigned: memberDeals.length,
        dealsWon: wonDeals.length,
        confirmedValue,
        followupsCompleted,
      };
    })
    .sort((a, b) => b.confirmedValue - a.confirmedValue || b.dealsWon - a.dealsWon);
}

export function calculateFulfilmentPercentage(
  deliverables: { status: string }[]
): { completed: number; total: number; percentage: number } {
  const total = deliverables.length;
  if (total === 0) return { completed: 0, total: 0, percentage: 0 };
  const completed = deliverables.filter((d) => d.status === "completed").length;
  return {
    completed,
    total,
    percentage: Math.round((completed / total) * 100),
  };
}
