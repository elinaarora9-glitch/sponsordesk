export type MemberRole = "owner" | "lead" | "member" | "viewer";

export type SalesStage =
  | "prospect"
  | "researching"
  | "contacted"
  | "replied"
  | "meeting_scheduled"
  | "negotiating"
  | "won"
  | "lost";

export type PaymentStatus = "unpaid" | "partial" | "paid" | "overdue";

export type PaymentRecordStatus = "pending" | "confirmed" | "failed" | "refunded";

export type DealPriority = "low" | "medium" | "high" | "urgent";

export type DeliverableStatus =
  | "not_started"
  | "in_progress"
  | "awaiting_approval"
  | "completed"
  | "blocked";

export type ActivityType =
  | "call"
  | "email"
  | "meeting"
  | "whatsapp"
  | "note"
  | "status_change"
  | "payment"
  | "deliverable_update";

export type VerificationStatus = "unverified" | "verified" | "bounced" | "outdated";

export const SALES_STAGES: {
  value: SalesStage;
  label: string;
  shortLabel: string;
  dotColor: string;
  bgClass: string;
}[] = [
  { value: "prospect", label: "Prospect", shortLabel: "Prospect", dotColor: "bg-slate-400", bgClass: "bg-slate-50" },
  { value: "researching", label: "Researching", shortLabel: "Research", dotColor: "bg-sky-500", bgClass: "bg-sky-50/50" },
  { value: "contacted", label: "Contacted", shortLabel: "Contacted", dotColor: "bg-blue-500", bgClass: "bg-blue-50/50" },
  { value: "replied", label: "Replied", shortLabel: "Replied", dotColor: "bg-indigo-500", bgClass: "bg-indigo-50/50" },
  { value: "meeting_scheduled", label: "Meeting Scheduled", shortLabel: "Meeting", dotColor: "bg-violet-500", bgClass: "bg-violet-50/50" },
  { value: "negotiating", label: "Negotiating", shortLabel: "Negotiating", dotColor: "bg-amber-500", bgClass: "bg-amber-50/50" },
  { value: "won", label: "Won", shortLabel: "Won", dotColor: "bg-emerald-500", bgClass: "bg-emerald-50/50" },
  { value: "lost", label: "Lost", shortLabel: "Lost", dotColor: "bg-rose-500", bgClass: "bg-rose-50/50" },
];

export const ACTIVITY_TYPES: { value: ActivityType; label: string }[] = [
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Meeting" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "note", label: "Note" },
  { value: "status_change", label: "Status Change" },
  { value: "payment", label: "Payment" },
  { value: "deliverable_update", label: "Deliverable Update" },
];

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  organization_id: string;
  name: string;
  event_name: string;
  edition: string;
  event_date: string | null;
  event_end_date: string | null;
  sponsorship_target_amount: number;
  currency: string;
  description: string | null;
  logo_url: string | null;
  is_archived: boolean;
  is_demo: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  user_id: string;
  workspace_id: string;
  role: MemberRole;
  joined_at: string;
  profile?: Profile;
}

export interface WorkspaceInvitation {
  id: string;
  workspace_id: string;
  email: string;
  role: MemberRole;
  token: string;
  invited_by: string;
  accepted_at: string | null;
  expires_at: string;
  created_at: string;
}

export interface Company {
  id: string;
  organization_id: string;
  name: string;
  normalized_name: string;
  industry: string | null;
  website: string | null;
  domain: string | null;
  city: string | null;
  country: string | null;
  company_size: string | null;
  notes: string | null;
  tags: string[];
  source: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Contact {
  id: string;
  organization_id: string;
  company_id: string;
  name: string;
  designation: string | null;
  department: string | null;
  email: string | null;
  phone: string | null;
  linkedin_url: string | null;
  source: string | null;
  verification_status: VerificationStatus;
  last_verified_at: string | null;
  last_contacted_at: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  company?: Pick<Company, "id" | "name" | "industry" | "domain">;
}

export const PACKAGE_TIERS: { value: string; label: string }[] = [
  { value: "title", label: "Title" },
  { value: "powered_by", label: "Powered By" },
  { value: "platinum", label: "Platinum" },
  { value: "gold", label: "Gold" },
  { value: "silver", label: "Silver" },
  { value: "bronze", label: "Bronze" },
  { value: "associate", label: "Associate" },
  { value: "in_kind", label: "In-Kind" },
  { value: "custom", label: "Custom" },
];

export const DELIVERABLE_CATEGORIES: string[] = [
  "Branding",
  "Print & Offline",
  "Digital",
  "Social Media",
  "On-Ground",
  "Stage",
  "Hospitality & Passes",
  "Custom",
];

export interface Package {
  id: string;
  workspace_id: string;
  name: string;
  tier: string;
  price: number;
  description: string | null;
  custom_benefits: string[];
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface PackageDeliverable {
  id: string;
  package_id: string;
  title: string;
  description: string | null;
  category: string;
  quantity: number;
  due_offset_days: number;
  created_at: string;
}

export interface PackageWithDeliverables extends Package {
  deliverables: PackageDeliverable[];
  dealsCount: number;
}

export interface Deal {
  id: string;
  workspace_id: string;
  company_id: string;
  primary_contact_id: string | null;
  owner_member_id: string | null;
  package_id: string | null;
  custom_package_name: string | null;
  sales_stage: SalesStage;
  stage_order: number;
  amount_quoted: number;
  amount_negotiated: number;
  amount_confirmed: number;
  payment_status: PaymentStatus;
  next_followup_date: string | null;
  next_action: string | null;
  priority: DealPriority;
  expected_close_date: string | null;
  loss_reason: string | null;
  last_activity_at: string | null;
  unanswered_outreach_count: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  company?: Pick<Company, "id" | "name" | "industry" | "city" | "domain" | "website">;
  primary_contact?: Pick<Contact, "id" | "name" | "designation" | "email" | "phone"> | null;
  owner?: Member | null;
  package?: Pick<Package, "id" | "name" | "tier" | "price"> | null;
}

export interface Payment {
  id: string;
  workspace_id: string;
  deal_id: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  reference_number: string | null;
  status: PaymentRecordStatus;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DealDeliverable {
  id: string;
  workspace_id: string;
  deal_id: string;
  package_deliverable_id: string | null;
  title: string;
  description: string | null;
  category: string;
  quantity: number;
  status: DeliverableStatus;
  owner_member_id: string | null;
  due_date: string | null;
  completed_at: string | null;
  proof_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Activity {
  id: string;
  workspace_id: string;
  deal_id: string | null;
  company_id: string | null;
  contact_id: string | null;
  created_by: string | null;
  activity_type: ActivityType;
  summary: string;
  activity_date: string;
  next_followup_date: string | null;
  sponsor_responded: boolean | null;
  metadata: Record<string, unknown>;
  created_at: string;
  company?: Pick<Company, "id" | "name"> | null;
  contact?: Pick<Contact, "id" | "name"> | null;
  deal?: Pick<Deal, "id" | "sales_stage"> | null;
  author?: Pick<Profile, "id" | "full_name" | "email"> | null;
}
