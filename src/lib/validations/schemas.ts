import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const signupSchema = z.object({
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const workspaceSchema = z.object({
  name: z.string().trim().min(2, "Workspace name is required").max(100),
  event_name: z.string().trim().min(2, "Event name is required").max(100),
  edition: z.string().trim().min(1, "Edition is required").max(40),
  event_date: z.string().optional().nullable(),
  event_end_date: z.string().optional().nullable(),
  sponsorship_target_amount: z.coerce.number().min(0, "Target cannot be negative"),
  currency: z.string().trim().length(3),
  description: z.string().trim().max(1000).optional().nullable(),
});

export const companySchema = z.object({
  name: z.string().trim().min(1, "Company name is required").max(150),
  industry: z.string().trim().max(100).optional().nullable(),
  website: z
    .string()
    .trim()
    .max(255)
    .optional()
    .nullable()
    .refine(
      (val) => !val || /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(val),
      "Enter a valid website URL or domain"
    ),
  city: z.string().trim().max(100).optional().nullable(),
  country: z.string().trim().max(100).optional().nullable(),
  company_size: z.string().trim().max(60).optional().nullable(),
  source: z.string().trim().max(100).optional().nullable(),
  tags: z.array(z.string().trim().min(1)).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const contactSchema = z.object({
  company_id: z.string().uuid("Select a valid company"),
  name: z.string().trim().min(1, "Contact name is required").max(120),
  designation: z.string().trim().max(120).optional().nullable(),
  department: z.string().trim().max(100).optional().nullable(),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .optional()
    .nullable()
    .or(z.literal("")),
  phone: z.string().trim().max(40).optional().nullable(),
  linkedin_url: z
    .string()
    .trim()
    .max(300)
    .optional()
    .nullable()
    .refine(
      (val) => !val || /^https?:\/\//i.test(val),
      "LinkedIn URL must start with http:// or https://"
    ),
  source: z.string().trim().max(100).optional().nullable(),
  verification_status: z.enum(["unverified", "verified", "bounced", "outdated"]),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const dealSchema = z.object({
  company_id: z.string().uuid("Select a company"),
  primary_contact_id: z.string().uuid().optional().nullable().or(z.literal("")),
  owner_member_id: z.string().uuid().optional().nullable().or(z.literal("")),
  package_id: z.string().uuid().optional().nullable().or(z.literal("")),
  custom_package_name: z.string().trim().max(120).optional().nullable(),
  sales_stage: z.enum([
    "prospect",
    "researching",
    "contacted",
    "replied",
    "meeting_scheduled",
    "negotiating",
    "won",
    "lost",
  ]),
  amount_quoted: z.coerce.number().min(0, "Amount cannot be negative"),
  amount_negotiated: z.coerce.number().min(0, "Amount cannot be negative"),
  amount_confirmed: z.coerce.number().min(0, "Amount cannot be negative"),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  next_followup_date: z.string().optional().nullable().or(z.literal("")),
  next_action: z.string().trim().max(300).optional().nullable(),
  expected_close_date: z.string().optional().nullable().or(z.literal("")),
  loss_reason: z.string().trim().max(500).optional().nullable(),
  notes: z.string().trim().max(3000).optional().nullable(),
});

export const activitySchema = z.object({
  deal_id: z.string().uuid().optional().nullable().or(z.literal("")),
  company_id: z.string().uuid().optional().nullable().or(z.literal("")),
  contact_id: z.string().uuid().optional().nullable().or(z.literal("")),
  activity_type: z.enum([
    "call",
    "email",
    "meeting",
    "whatsapp",
    "note",
    "status_change",
    "payment",
    "deliverable_update",
  ]),
  summary: z.string().trim().min(2, "Add a brief summary").max(2000),
  activity_date: z.string().optional(),
  next_followup_date: z.string().optional().nullable().or(z.literal("")),
  sponsor_responded: z.boolean().optional().nullable(),
});

export const invitationSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  role: z.enum(["owner", "lead", "member", "viewer"]),
});

export const packageDeliverableSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Deliverable title is required").max(200),
  category: z.string().trim().min(1, "Category is required").max(80),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1")
    .max(10000, "Quantity is too large"),
  description: z.string().trim().max(500).optional().nullable(),
  due_offset_days: z.coerce
    .number()
    .int("Due offset must be a whole number")
    .min(-365, "Offset must be between -365 and 365 days")
    .max(365, "Offset must be between -365 and 365 days")
    .optional(),
});

export const packageSchema = z.object({
  name: z.string().trim().min(1, "Package name is required").max(120),
  tier: z.string().trim().min(1, "Tier is required").max(50),
  price: z.coerce
    .number()
    .min(0, "Price cannot be negative")
    .max(1000000000, "Price exceeds maximum allowed value"),
  description: z.string().trim().max(1000).optional().nullable(),
  custom_benefits: z.array(z.string().trim().min(1).max(200)).max(30).optional(),
  is_active: z.boolean().optional(),
  deliverables: z
    .array(packageDeliverableSchema)
    .max(100, "A package can have at most 100 deliverable templates")
    .optional(),
});
