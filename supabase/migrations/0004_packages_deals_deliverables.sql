-- 0004_packages_deals_deliverables.sql
-- Packages, Deliverable Templates, Sponsorship Deals, and Deal-Specific Deliverable Snapshots

CREATE TABLE IF NOT EXISTS public.packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  tier TEXT NOT NULL DEFAULT 'custom',
  price NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  description TEXT,
  custom_benefits TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.package_deliverables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id UUID NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  description TEXT,
  category TEXT NOT NULL DEFAULT 'Branding',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  due_offset_days INTEGER NOT NULL DEFAULT -7,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
  primary_contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  owner_member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
  package_id UUID REFERENCES public.packages(id) ON DELETE SET NULL,
  custom_package_name TEXT,
  sales_stage public.sales_stage NOT NULL DEFAULT 'prospect',
  stage_order INTEGER NOT NULL DEFAULT 0,
  amount_quoted NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (amount_quoted >= 0),
  amount_negotiated NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (amount_negotiated >= 0),
  amount_confirmed NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (amount_confirmed >= 0),
  payment_status public.payment_status NOT NULL DEFAULT 'unpaid',
  next_followup_date DATE,
  next_action TEXT,
  priority public.deal_priority NOT NULL DEFAULT 'medium',
  expected_close_date DATE,
  loss_reason TEXT,
  last_activity_at TIMESTAMPTZ,
  unanswered_outreach_count INTEGER NOT NULL DEFAULT 0 CHECK (unanswered_outreach_count >= 0),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.deal_deliverables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  package_deliverable_id UUID REFERENCES public.package_deliverables(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  description TEXT,
  category TEXT NOT NULL DEFAULT 'Branding',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  status public.deliverable_status NOT NULL DEFAULT 'not_started',
  owner_member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
  due_date DATE,
  completed_at TIMESTAMPTZ,
  proof_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
