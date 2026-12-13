import { Badge } from "@/components/ui/badge";
import {
  SALES_STAGES,
  type DealPriority,
  type DeliverableStatus,
  type MemberRole,
  type PaymentStatus,
  type SalesStage,
  type VerificationStatus,
} from "@/types/database";
import { ROLE_LABELS } from "@/lib/auth/permissions";

export function StageBadge({ stage }: { stage: SalesStage }) {
  const meta = SALES_STAGES.find((s) => s.value === stage);
  const variant =
    stage === "won"
      ? "success"
      : stage === "lost"
      ? "destructive"
      : stage === "negotiating"
      ? "warning"
      : stage === "prospect"
      ? "secondary"
      : "default";

  return (
    <Badge variant={variant} className="gap-1.5 whitespace-nowrap">
      <span className={`h-1.5 w-1.5 rounded-full ${meta?.dotColor || "bg-slate-400"}`} />
      {meta?.label || stage}
    </Badge>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const config: Record<PaymentStatus, { label: string; variant: "success" | "warning" | "destructive" | "secondary" }> = {
    paid: { label: "Paid", variant: "success" },
    partial: { label: "Partial", variant: "warning" },
    overdue: { label: "Overdue", variant: "destructive" },
    unpaid: { label: "Unpaid", variant: "secondary" },
  };
  const item = config[status] || config.unpaid;
  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function PriorityBadge({ priority }: { priority: DealPriority }) {
  const config: Record<DealPriority, { label: string; variant: "destructive" | "warning" | "default" | "secondary" }> = {
    urgent: { label: "Urgent", variant: "destructive" },
    high: { label: "High", variant: "warning" },
    medium: { label: "Medium", variant: "default" },
    low: { label: "Low", variant: "secondary" },
  };
  const item = config[priority] || config.medium;
  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function RoleBadge({ role }: { role: MemberRole }) {
  const variant =
    role === "owner" ? "default" : role === "lead" ? "success" : role === "viewer" ? "outline" : "secondary";
  return <Badge variant={variant}>{ROLE_LABELS[role] || role}</Badge>;
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const config: Record<VerificationStatus, { label: string; variant: "success" | "destructive" | "warning" | "secondary" }> = {
    verified: { label: "Verified", variant: "success" },
    bounced: { label: "Bounced", variant: "destructive" },
    outdated: { label: "Outdated", variant: "warning" },
    unverified: { label: "Unverified", variant: "secondary" },
  };
  const item = config[status] || config.unverified;
  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function DeliverableStatusBadge({ status }: { status: DeliverableStatus }) {
  const config: Record<DeliverableStatus, { label: string; variant: "success" | "warning" | "destructive" | "default" | "secondary" }> = {
    completed: { label: "Completed", variant: "success" },
    in_progress: { label: "In Progress", variant: "default" },
    awaiting_approval: { label: "Awaiting Approval", variant: "warning" },
    blocked: { label: "Blocked", variant: "destructive" },
    not_started: { label: "Not Started", variant: "secondary" },
  };
  const item = config[status] || config.not_started;
  return <Badge variant={item.variant}>{item.label}</Badge>;
}
