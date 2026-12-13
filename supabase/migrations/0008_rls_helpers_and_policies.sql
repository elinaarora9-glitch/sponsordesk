-- 0008_rls_helpers_and_policies.sql
-- Security Definer RLS helpers + complete Row Level Security policies on every workspace/org table

-- ==========================================
-- 1. SECURITY DEFINER HELPERS
-- ==========================================
CREATE OR REPLACE FUNCTION public.auth_workspace_role(p_workspace_id UUID)
RETURNS public.member_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.members
   WHERE workspace_id = p_workspace_id
     AND user_id = auth.uid()
   LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_workspace_member(p_workspace_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.members
     WHERE workspace_id = p_workspace_id
       AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_workspace_role(p_workspace_id UUID, p_roles public.member_role[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.members
     WHERE workspace_id = p_workspace_id
       AND user_id = auth.uid()
       AND role = ANY(p_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.current_member_id(p_workspace_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.members
   WHERE workspace_id = p_workspace_id
     AND user_id = auth.uid()
   LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_organization_member(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.members m
      JOIN public.workspaces w ON w.id = m.workspace_id
     WHERE w.organization_id = p_org_id
       AND m.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_organization_role(p_org_id UUID, p_roles public.member_role[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.members m
      JOIN public.workspaces w ON w.id = m.workspace_id
     WHERE w.organization_id = p_org_id
       AND m.user_id = auth.uid()
       AND m.role = ANY(p_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.workspace_org_id(p_workspace_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id FROM public.workspaces WHERE id = p_workspace_id LIMIT 1;
$$;

-- ==========================================
-- 2. ENABLE RLS ON ALL TABLES
-- ==========================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deal_deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_editions ENABLE ROW LEVEL SECURITY;

-- ==========================================
-- 3. POLICIES
-- ==========================================

-- PROFILES: Users see themselves and teammates sharing a workspace
CREATE POLICY profiles_select ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
        FROM public.members m1
        JOIN public.members m2 ON m1.workspace_id = m2.workspace_id
       WHERE m1.user_id = auth.uid()
         AND m2.user_id = public.profiles.id
    )
  );

CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ORGANIZATIONS
CREATE POLICY organizations_select ON public.organizations FOR SELECT
  USING (public.is_organization_member(id) OR created_by = auth.uid());

CREATE POLICY organizations_insert ON public.organizations FOR INSERT
  WITH CHECK (created_by = auth.uid());

CREATE POLICY organizations_update ON public.organizations FOR UPDATE
  USING (public.has_organization_role(id, ARRAY['owner']::public.member_role[]));

-- WORKSPACES
CREATE POLICY workspaces_select ON public.workspaces FOR SELECT
  USING (public.is_workspace_member(id) OR public.is_organization_member(organization_id));

CREATE POLICY workspaces_insert ON public.workspaces FOR INSERT
  WITH CHECK (created_by = auth.uid());

CREATE POLICY workspaces_update ON public.workspaces FOR UPDATE
  USING (public.has_workspace_role(id, ARRAY['owner']::public.member_role[]))
  WITH CHECK (public.has_workspace_role(id, ARRAY['owner']::public.member_role[]));

CREATE POLICY workspaces_delete ON public.workspaces FOR DELETE
  USING (public.has_workspace_role(id, ARRAY['owner']::public.member_role[]));

-- MEMBERS
CREATE POLICY members_select ON public.members FOR SELECT
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY members_insert ON public.members FOR INSERT
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner']::public.member_role[])
    OR (
      public.has_workspace_role(workspace_id, ARRAY['lead']::public.member_role[])
      AND role IN ('member', 'viewer')
    )
  );

CREATE POLICY members_update ON public.members FOR UPDATE
  USING (public.has_workspace_role(workspace_id, ARRAY['owner']::public.member_role[]))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner']::public.member_role[]));

CREATE POLICY members_delete ON public.members FOR DELETE
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner']::public.member_role[])
    AND user_id <> auth.uid()
  );

-- WORKSPACE INVITATIONS
CREATE POLICY invitations_select ON public.workspace_invitations FOR SELECT
  USING (
    public.is_workspace_member(workspace_id)
    OR lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  );

CREATE POLICY invitations_insert ON public.workspace_invitations FOR INSERT
  WITH CHECK (
    invited_by = auth.uid()
    AND (
      public.has_workspace_role(workspace_id, ARRAY['owner']::public.member_role[])
      OR (
        public.has_workspace_role(workspace_id, ARRAY['lead']::public.member_role[])
        AND role IN ('member', 'viewer')
      )
    )
  );

CREATE POLICY invitations_delete ON public.workspace_invitations FOR DELETE
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

-- COMPANIES (Organization-scoped for cross-edition reuse, strictly isolated across unrelated orgs)
CREATE POLICY companies_select ON public.companies FOR SELECT
  USING (public.is_organization_member(organization_id));

CREATE POLICY companies_insert ON public.companies FOR INSERT
  WITH CHECK (public.has_organization_role(organization_id, ARRAY['owner', 'lead', 'member']::public.member_role[]));

CREATE POLICY companies_update ON public.companies FOR UPDATE
  USING (
    public.has_organization_role(organization_id, ARRAY['owner', 'lead']::public.member_role[])
    OR (
      public.has_organization_role(organization_id, ARRAY['member']::public.member_role[])
      AND (
        created_by = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.deals d
            JOIN public.members m ON m.id = d.owner_member_id
           WHERE d.company_id = public.companies.id
             AND m.user_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY companies_delete ON public.companies FOR DELETE
  USING (public.has_organization_role(organization_id, ARRAY['owner', 'lead']::public.member_role[]));

-- WORKSPACE COMPANIES
CREATE POLICY workspace_companies_select ON public.workspace_companies FOR SELECT
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY workspace_companies_insert ON public.workspace_companies FOR INSERT
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead', 'member']::public.member_role[]));

CREATE POLICY workspace_companies_update ON public.workspace_companies FOR UPDATE
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[])
    OR (
      public.has_workspace_role(workspace_id, ARRAY['member']::public.member_role[])
      AND owner_member_id = public.current_member_id(workspace_id)
    )
  );

CREATE POLICY workspace_companies_delete ON public.workspace_companies FOR DELETE
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

-- CONTACTS (Organization-scoped)
CREATE POLICY contacts_select ON public.contacts FOR SELECT
  USING (public.is_organization_member(organization_id));

CREATE POLICY contacts_insert ON public.contacts FOR INSERT
  WITH CHECK (public.has_organization_role(organization_id, ARRAY['owner', 'lead', 'member']::public.member_role[]));

CREATE POLICY contacts_update ON public.contacts FOR UPDATE
  USING (
    public.has_organization_role(organization_id, ARRAY['owner', 'lead']::public.member_role[])
    OR (
      public.has_organization_role(organization_id, ARRAY['member']::public.member_role[])
      AND (
        created_by = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.deals d
            JOIN public.members m ON m.id = d.owner_member_id
           WHERE d.company_id = public.contacts.company_id
             AND m.user_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY contacts_delete ON public.contacts FOR DELETE
  USING (public.has_organization_role(organization_id, ARRAY['owner', 'lead']::public.member_role[]));

-- PACKAGES & PACKAGE DELIVERABLES
CREATE POLICY packages_select ON public.packages FOR SELECT
  USING (
    public.is_workspace_member(workspace_id)
    OR public.is_organization_member(public.workspace_org_id(workspace_id))
  );

CREATE POLICY packages_insert ON public.packages FOR INSERT
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

CREATE POLICY packages_update ON public.packages FOR UPDATE
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

CREATE POLICY packages_delete ON public.packages FOR DELETE
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

CREATE POLICY pkg_deliverables_select ON public.package_deliverables FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.packages p
       WHERE p.id = package_id
         AND (public.is_workspace_member(p.workspace_id) OR public.is_organization_member(public.workspace_org_id(p.workspace_id)))
    )
  );

CREATE POLICY pkg_deliverables_write ON public.package_deliverables FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.packages p
       WHERE p.id = package_id
         AND public.has_workspace_role(p.workspace_id, ARRAY['owner', 'lead']::public.member_role[])
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.packages p
       WHERE p.id = package_id
         AND public.has_workspace_role(p.workspace_id, ARRAY['owner', 'lead']::public.member_role[])
    )
  );

-- DEALS
-- Read: Workspace members can view all workspace deals (preventing duplicate outreach),
-- plus read-only access to sibling editions within the SAME organization for "Previously Sponsored" history.
-- Unrelated organizations have zero visibility.
CREATE POLICY deals_select ON public.deals FOR SELECT
  USING (
    public.is_workspace_member(workspace_id)
    OR public.is_organization_member(public.workspace_org_id(workspace_id))
  );

CREATE POLICY deals_insert ON public.deals FOR INSERT
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[])
    OR (
      public.has_workspace_role(workspace_id, ARRAY['member']::public.member_role[])
      AND (owner_member_id IS NULL OR owner_member_id = public.current_member_id(workspace_id))
    )
  );

CREATE POLICY deals_update ON public.deals FOR UPDATE
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[])
    OR (
      public.has_workspace_role(workspace_id, ARRAY['member']::public.member_role[])
      AND owner_member_id = public.current_member_id(workspace_id)
    )
  )
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[])
    OR (
      public.has_workspace_role(workspace_id, ARRAY['member']::public.member_role[])
      AND owner_member_id = public.current_member_id(workspace_id)
    )
  );

CREATE POLICY deals_delete ON public.deals FOR DELETE
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

-- DEAL DELIVERABLES
CREATE POLICY deal_deliverables_select ON public.deal_deliverables FOR SELECT
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY deal_deliverables_insert ON public.deal_deliverables FOR INSERT
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[])
    OR (
      public.has_workspace_role(workspace_id, ARRAY['member']::public.member_role[])
      AND EXISTS (
        SELECT 1 FROM public.deals d
         WHERE d.id = deal_id
           AND d.owner_member_id = public.current_member_id(workspace_id)
      )
    )
  );

CREATE POLICY deal_deliverables_update ON public.deal_deliverables FOR UPDATE
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[])
    OR (
      public.has_workspace_role(workspace_id, ARRAY['member']::public.member_role[])
      AND (
        owner_member_id = public.current_member_id(workspace_id)
        OR EXISTS (
          SELECT 1 FROM public.deals d
           WHERE d.id = deal_id
             AND d.owner_member_id = public.current_member_id(workspace_id)
        )
      )
    )
  );

CREATE POLICY deal_deliverables_delete ON public.deal_deliverables FOR DELETE
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

-- PAYMENTS
CREATE POLICY payments_select ON public.payments FOR SELECT
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY payments_insert ON public.payments FOR INSERT
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

CREATE POLICY payments_update ON public.payments FOR UPDATE
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

CREATE POLICY payments_delete ON public.payments FOR DELETE
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

-- ACTIVITIES
CREATE POLICY activities_select ON public.activities FOR SELECT
  USING (
    public.is_workspace_member(workspace_id)
    OR public.is_organization_member(public.workspace_org_id(workspace_id))
  );

CREATE POLICY activities_insert ON public.activities FOR INSERT
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'lead', 'member']::public.member_role[])
    AND (created_by IS NULL OR created_by = auth.uid())
  );

CREATE POLICY activities_update ON public.activities FOR UPDATE
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[])
    OR (
      public.has_workspace_role(workspace_id, ARRAY['member']::public.member_role[])
      AND created_by = auth.uid()
    )
  );

CREATE POLICY activities_delete ON public.activities FOR DELETE
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[])
    OR (
      public.has_workspace_role(workspace_id, ARRAY['member']::public.member_role[])
      AND created_by = auth.uid()
    )
  );

-- EMAIL TEMPLATES
CREATE POLICY email_templates_select ON public.email_templates FOR SELECT
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY email_templates_insert ON public.email_templates FOR INSERT
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

CREATE POLICY email_templates_update ON public.email_templates FOR UPDATE
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

CREATE POLICY email_templates_delete ON public.email_templates FOR DELETE
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead']::public.member_role[]));

-- NOTIFICATIONS
CREATE POLICY notifications_select ON public.notifications FOR SELECT
  USING (user_id = auth.uid() AND public.is_workspace_member(workspace_id));

CREATE POLICY notifications_insert ON public.notifications FOR INSERT
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'lead', 'member']::public.member_role[]));

CREATE POLICY notifications_update ON public.notifications FOR UPDATE
  USING (user_id = auth.uid() AND public.is_workspace_member(workspace_id));

CREATE POLICY notifications_delete ON public.notifications FOR DELETE
  USING (user_id = auth.uid());

-- AUDIT LOGS (Immutable append-only)
CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY audit_logs_insert ON public.audit_logs FOR INSERT
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'lead', 'member']::public.member_role[])
    AND (actor_id IS NULL OR actor_id = auth.uid())
  );

-- WORKSPACE EDITIONS
CREATE POLICY workspace_editions_select ON public.workspace_editions FOR SELECT
  USING (public.is_organization_member(organization_id));

CREATE POLICY workspace_editions_insert ON public.workspace_editions FOR INSERT
  WITH CHECK (public.has_workspace_role(source_workspace_id, ARRAY['owner']::public.member_role[]));
