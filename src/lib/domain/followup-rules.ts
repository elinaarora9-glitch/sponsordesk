import { differenceInCalendarDays, parseISO, isValid } from "date-fns";
import type { Deal } from "@/types/database";

export type FollowUpBucket =
  | "overdue"
  | "due_today"
  | "upcoming"
  | "waiting_response"
  | "no_followup";

export interface FollowUpAlert {
  code: "idle_7_days" | "high_value_overdue" | "repeated_unanswered" | "missing_next_action";
  severity: "warning" | "critical";
  message: string;
  suggestedAction: string;
}

export function classifyFollowUpBucket(deal: Deal, today = new Date()): FollowUpBucket {
  if (deal.next_followup_date) {
    const parsed = parseISO(deal.next_followup_date);
    if (isValid(parsed)) {
      const diff = differenceInCalendarDays(parsed, today);
      if (diff < 0) return "overdue";
      if (diff === 0) return "due_today";
      if (deal.sales_stage === "contacted" && deal.unanswered_outreach_count > 0) {
        return "waiting_response";
      }
      return "upcoming";
    }
  }
  if (deal.sales_stage === "contacted" && deal.unanswered_outreach_count > 0) {
    return "waiting_response";
  }
  return "no_followup";
}

export function evaluateDealIntelligence(
  deal: Deal,
  highValueThreshold = 150000,
  today = new Date()
): FollowUpAlert[] {
  if (deal.sales_stage === "lost") return [];
  const alerts: FollowUpAlert[] = [];

  const lastRef = deal.last_activity_at || deal.created_at;
  const parsedLast = parseISO(lastRef);
  const idleDays = isValid(parsedLast) ? differenceInCalendarDays(today, parsedLast) : 0;

  if (idleDays >= 7 && deal.sales_stage !== "won") {
    alerts.push({
      code: "idle_7_days",
      severity: "warning",
      message: `No recorded activity for ${idleDays} days`,
      suggestedAction: "Send a concise check-in or switch channel (phone/WhatsApp).",
    });
  }

  const dealValue = Math.max(
    Number(deal.amount_confirmed) || 0,
    Number(deal.amount_negotiated) || 0,
    Number(deal.amount_quoted) || 0
  );
  if (deal.next_followup_date) {
    const parsedNext = parseISO(deal.next_followup_date);
    if (isValid(parsedNext) && differenceInCalendarDays(parsedNext, today) < 0 && dealValue >= highValueThreshold) {
      alerts.push({
        code: "high_value_overdue",
        severity: "critical",
        message: "High-value deal has an overdue follow-up",
        suggestedAction: "Prioritize outreach today or escalate to Sponsorship Lead.",
      });
    }
  }

  if (deal.unanswered_outreach_count >= 2 && deal.sales_stage !== "won") {
    alerts.push({
      code: "repeated_unanswered",
      severity: "warning",
      message: `${deal.unanswered_outreach_count} unanswered outreach attempts`,
      suggestedAction: "Try an alternate contact at the company or share a tailored deck.",
    });
  }

  if (!deal.next_followup_date && deal.sales_stage !== "won") {
    alerts.push({
      code: "missing_next_action",
      severity: "warning",
      message: "No next follow-up date scheduled",
      suggestedAction: "Schedule a follow-up date so this prospect does not slip.",
    });
  }

  return alerts;
}
