-- 0003_companies_and_contacts.sql
-- Organization-scoped Company Registry, Workspace-Company links, and Contacts

CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  normalized_name TEXT NOT NULL,
  industry TEXT,
  website TEXT,
  domain TEXT,
  city TEXT,
  country TEXT DEFAULT 'India',
  company_size TEXT,
  notes TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  source TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_companies_org_normalized_name UNIQUE (organization_id, normalized_name)
);

CREATE TABLE IF NOT EXISTS public.workspace_companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  owner_member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
  workspace_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_workspace_companies UNIQUE (workspace_id, company_id)
);

CREATE TABLE IF NOT EXISTS public.contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  designation TEXT,
  department TEXT,
  email TEXT,
  phone TEXT,
  linkedin_url TEXT,
  source TEXT,
  verification_status public.verification_status NOT NULL DEFAULT 'unverified',
  last_verified_at TIMESTAMPTZ,
  last_contacted_at TIMESTAMPTZ,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
