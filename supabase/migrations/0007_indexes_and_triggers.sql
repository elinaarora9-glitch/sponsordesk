-- 0007_indexes_and_triggers.sql
-- Performance indexes, normalization triggers, financial sync triggers, and transactional RPCs

-- ==========================================
-- 1. INDEXES
-- ==========================================
CREATE INDEX IF NOT EXISTS idx_workspaces_org ON public.workspaces (organization_id);
CREATE INDEX IF NOT EXISTS idx_members_workspace ON public.members (workspace_id);
CREATE INDEX IF NOT EXISTS idx_members_user ON public.members (user_id);
CREATE INDEX IF NOT EXISTS idx_invitations_workspace ON public.workspace_invitations (workspace_id);
CREATE INDEX IF NOT EXISTS idx_invitations_email ON public.workspace_invitations (lower(email));

CREATE INDEX IF NOT EXISTS idx_companies_org_domain ON public.companies (organization_id, domain);
CREATE INDEX IF NOT EXISTS idx_companies_tags_gin ON public.companies USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_companies_norm_trgm ON public.companies USING GIN (normalized_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_workspace_companies_ws ON public.workspace_companies (workspace_id);

CREATE INDEX IF NOT EXISTS idx_contacts_company ON public.contacts (company_id);
CREATE INDEX IF NOT EXISTS idx_contacts_org_email ON public.contacts (organization_id, lower(email));

CREATE INDEX IF NOT EXISTS idx_packages_workspace ON public.packages (workspace_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_pkg_deliverables_pkg ON public.package_deliverables (package_id);

CREATE INDEX IF NOT EXISTS idx_deals_workspace_stage ON public.deals (workspace_id, sales_stage, stage_order);
CREATE INDEX IF NOT EXISTS idx_deals_workspace_owner ON public.deals (workspace_id, owner_member_id);
CREATE INDEX IF NOT EXISTS idx_deals_workspace_followup ON public.deals (workspace_id, next_followup_date);
CREATE INDEX IF NOT EXISTS idx_deals_company_workspace ON public.deals (company_id, workspace_id);

CREATE INDEX IF NOT EXISTS idx_deal_deliverables_ws_status ON public.deal_deliverables (workspace_id, status, due_date);
CREATE INDEX IF NOT EXISTS idx_deal_deliverables_deal ON public.deal_deliverables (deal_id, status);
CREATE INDEX IF NOT EXISTS idx_deal_deliverables_owner ON public.deal_deliverables (workspace_id, owner_member_id);

CREATE INDEX IF NOT EXISTS idx_payments_ws_deal ON public.payments (workspace_id, deal_id, status);
CREATE INDEX IF NOT EXISTS idx_activities_ws_date ON public.activities (workspace_id, activity_date DESC);
CREATE INDEX IF NOT EXISTS idx_activities_deal_date ON public.activities (deal_id, activity_date DESC);
CREATE INDEX IF NOT EXISTS idx_activities_company_date ON public.activities (company_id, activity_date DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications (user_id, workspace_id, read_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_ws_created ON public.audit_logs (workspace_id, created_at DESC);

-- ==========================================
-- 2. UTILITY TRIGGERS
-- ==========================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'organizations', 'workspaces', 'companies', 'contacts',
    'packages', 'deals', 'deal_deliverables', 'payments', 'email_templates'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      t, t
    );
  END LOOP;
END $$;

-- Auto-create profile when a user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, 'User'), '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = CASE WHEN public.profiles.full_name = '' THEN EXCLUDED.full_name ELSE public.profiles.full_name END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auth_user_created ON auth.users;
CREATE TRIGGER trg_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Deterministic company name & domain normalization
CREATE OR REPLACE FUNCTION public.normalize_company_name(raw_name TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  cleaned TEXT;
BEGIN
  cleaned := lower(trim(COALESCE(raw_name, '')));
  cleaned := regexp_replace(cleaned, '\m(private|pvt|limited|ltd|incorporated|inc|llc|llp|corp|corporation|co)\M\.?', '', 'g');
  cleaned := regexp_replace(cleaned, '[^a-z0-9]+', ' ', 'g');
  cleaned := trim(regexp_replace(cleaned, '\s+', ' ', 'g'));
  RETURN cleaned;
END;
$$;

CREATE OR REPLACE FUNCTION public.extract_domain(raw_url TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  d TEXT;
BEGIN
  IF raw_url IS NULL OR trim(raw_url) = '' THEN
    RETURN NULL;
  END IF;
  d := lower(trim(raw_url));
  d := regexp_replace(d, '^https?://', '');
  d := regexp_replace(d, '^www\.', '');
  d := split_part(d, '/', 1);
  d := split_part(d, '?', 1);
  d := split_part(d, ':', 1);
  RETURN NULLIF(d, '');
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_companies_normalize_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.normalized_name := public.normalize_company_name(NEW.name);
  IF NEW.normalized_name = '' THEN
    NEW.normalized_name := lower(trim(NEW.name));
  END IF;
  IF NEW.domain IS NULL OR trim(NEW.domain) = '' THEN
    NEW.domain := public.extract_domain(NEW.website);
  ELSE
    NEW.domain := public.extract_domain(NEW.domain);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_companies_normalize ON public.companies;
CREATE TRIGGER trg_companies_normalize
  BEFORE INSERT OR UPDATE OF name, website, domain ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.trg_companies_normalize_fn();

-- ==========================================
-- 3. FINANCIAL INTEGRITY TRIGGER
-- ==========================================
-- Keeps deals.payment_status synchronized with confirmed payments vs amount_confirmed
CREATE OR REPLACE FUNCTION public.sync_deal_payment_status(p_deal_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_confirmed_amount NUMERIC(14, 2);
  v_received_amount NUMERIC(14, 2);
  v_stage public.sales_stage;
  v_new_status public.payment_status;
BEGIN
  SELECT amount_confirmed, sales_stage
    INTO v_confirmed_amount, v_stage
    FROM public.deals
   WHERE id = p_deal_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT COALESCE(SUM(amount), 0)
    INTO v_received_amount
    FROM public.payments
   WHERE deal_id = p_deal_id
     AND status = 'confirmed';

  IF v_received_amount <= 0 THEN
    v_new_status := 'unpaid';
  ELSIF v_confirmed_amount > 0 AND v_received_amount >= v_confirmed_amount THEN
    v_new_status := 'paid';
  ELSE
    v_new_status := 'partial';
  END IF;

  UPDATE public.deals
     SET payment_status = v_new_status
   WHERE id = p_deal_id
     AND payment_status IS DISTINCT FROM v_new_status;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_payments_sync_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.sync_deal_payment_status(OLD.deal_id);
    RETURN OLD;
  ELSE
    PERFORM public.sync_deal_payment_status(NEW.deal_id);
    RETURN NEW;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_payments_sync ON public.payments;
CREATE TRIGGER trg_payments_sync
  AFTER INSERT OR UPDATE OR DELETE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.trg_payments_sync_fn();

-- Update deal.last_activity_at & contact.last_contacted_at when activities are logged
CREATE OR REPLACE FUNCTION public.trg_activities_sync_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.deal_id IS NOT NULL THEN
    UPDATE public.deals
       SET last_activity_at = GREATEST(COALESCE(last_activity_at, NEW.activity_date), NEW.activity_date),
           next_followup_date = COALESCE(NEW.next_followup_date, next_followup_date),
           unanswered_outreach_count = CASE
             WHEN NEW.sponsor_responded IS TRUE THEN 0
             WHEN NEW.sponsor_responded IS FALSE AND NEW.activity_type IN ('call', 'email', 'whatsapp') THEN unanswered_outreach_count + 1
             ELSE unanswered_outreach_count
           END
     WHERE id = NEW.deal_id;
  END IF;

  IF NEW.contact_id IS NOT NULL AND NEW.activity_type IN ('call', 'email', 'meeting', 'whatsapp') THEN
    UPDATE public.contacts
       SET last_contacted_at = GREATEST(COALESCE(last_contacted_at, NEW.activity_date), NEW.activity_date)
     WHERE id = NEW.contact_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_activities_sync ON public.activities;
CREATE TRIGGER trg_activities_sync
  AFTER INSERT ON public.activities
  FOR EACH ROW EXECUTE FUNCTION public.trg_activities_sync_fn();

-- ==========================================
-- 4. TRANSACTIONAL RPC FUNCTIONS
-- ==========================================

-- Create a brand-new standalone workspace with its own private organization + owner membership + default templates
CREATE OR REPLACE FUNCTION public.create_workspace_with_org(
  p_name TEXT,
  p_event_name TEXT,
  p_edition TEXT DEFAULT '2026',
  p_event_date DATE DEFAULT NULL,
  p_event_end_date DATE DEFAULT NULL,
  p_target_amount NUMERIC DEFAULT 0,
  p_currency TEXT DEFAULT 'INR',
  p_description TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_org_id UUID;
  v_ws_id UUID;
  v_slug TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Ensure profile exists
  INSERT INTO public.profiles (id, email, full_name)
  SELECT id, COALESCE(email, ''), COALESCE(raw_user_meta_data->>'full_name', split_part(COALESCE(email, 'User'), '@', 1))
    FROM auth.users WHERE id = v_user_id
  ON CONFLICT (id) DO NOTHING;

  v_slug := regexp_replace(lower(trim(p_event_name)), '[^a-z0-9]+', '-', 'g') || '-' || substr(gen_random_uuid()::text, 1, 8);

  INSERT INTO public.organizations (name, slug, created_by)
  VALUES (p_event_name, v_slug, v_user_id)
  RETURNING id INTO v_org_id;

  INSERT INTO public.workspaces (
    organization_id, name, event_name, edition, event_date, event_end_date,
    sponsorship_target_amount, currency, description, created_by
  )
  VALUES (
    v_org_id, p_name, p_event_name, p_edition, p_event_date, p_event_end_date,
    COALESCE(p_target_amount, 0), COALESCE(NULLIF(upper(trim(p_currency)), ''), 'INR'), p_description, v_user_id
  )
  RETURNING id INTO v_ws_id;

  INSERT INTO public.members (user_id, workspace_id, role)
  VALUES (v_user_id, v_ws_id, 'owner');

  -- Seed editable default sponsorship packages
  INSERT INTO public.packages (workspace_id, name, tier, price, description, sort_order) VALUES
    (v_ws_id, 'Title Sponsor', 'title', 500000, 'Headline naming rights and flagship visibility across all festival assets.', 1),
    (v_ws_id, 'Powered By Sponsor', 'powered_by', 300000, 'Co-branding visibility on primary stages, merchandise, and digital campaigns.', 2),
    (v_ws_id, 'Gold Sponsor', 'gold', 150000, 'High-impact stall placement, logo visibility, and social media promotions.', 3),
    (v_ws_id, 'Silver Sponsor', 'silver', 75000, 'Dedicated booth space, website presence, and stage shoutouts.', 4),
    (v_ws_id, 'Associate Sponsor', 'associate', 35000, 'Logo placement on event collateral and digital mentions.', 5),
    (v_ws_id, 'In-Kind Partner', 'in_kind', 0, 'Product, food, beverage, or service sponsorship exchange.', 6);

  -- Seed starter email templates (MVP Section 14)
  INSERT INTO public.email_templates (workspace_id, name, category, subject, body) VALUES
    (v_ws_id, 'Initial Outreach', 'initial_outreach',
     'Sponsorship Partnership Opportunity — {{event_name}}',
     E'Hi {{contact_name}},\n\nI am reaching out from the organizing team of {{event_name}} (scheduled for {{event_date}}). We would love to explore a sponsorship partnership with {{company}}.\n\nCould we schedule a brief 15-minute call this week to share our audience demographics and tailored sponsorship options?\n\nBest regards,\nSponsorship Team — {{event_name}}'),
    (v_ws_id, 'Gentle Follow-Up', 'follow_up',
     'Following up: {{company}} x {{event_name}}',
     E'Hi {{contact_name}},\n\nI wanted to follow up on my previous note regarding {{event_name}} on {{event_date}}. We have a few prominent visibility slots remaining that align closely with {{company}}.\n\nLet me know a convenient time to connect.\n\nBest regards,\nSponsorship Team'),
    (v_ws_id, 'Meeting Request', 'meeting_request',
     'Quick call: {{event_name}} sponsorship deliverables for {{company}}',
     E'Hi {{contact_name}},\n\nThank you for your interest in {{event_name}}. Would you be available for a short call this week to walk through the {{package}} deliverables and customize them for {{company}}?\n\nBest regards,\nSponsorship Team'),
    (v_ws_id, 'Sponsorship Proposal', 'proposal',
     'Sponsorship Proposal — {{package}} for {{company}}',
     E'Hi {{contact_name}},\n\nPlease find our proposed {{package}} partnership details for {{company}} at {{event_name}} ({{event_date}}) valued at {{amount}}.\n\nWe are happy to tailor deliverables to fit your campaign objectives.\n\nWarm regards,\nSponsorship Team'),
    (v_ws_id, 'Negotiation Recap', 'negotiation',
     'Updated terms — {{company}} x {{event_name}}',
     E'Hi {{contact_name}},\n\nThank you for the productive discussion today. As discussed, we have updated the {{package}} commitment to {{amount}} with the agreed custom deliverables.\n\nPlease reply to confirm so we can share the formal MoU.\n\nBest regards,\nSponsorship Team'),
    (v_ws_id, 'Sponsorship Confirmation', 'confirmation',
     'Welcome aboard {{company}} — Confirmed {{package}} for {{event_name}}',
     E'Hi {{contact_name}},\n\nWe are thrilled to officially welcome {{company}} as our {{package}} for {{event_name}}! Our deliverables team will coordinate logo assets and timelines shortly.\n\nWarm regards,\nSponsorship Team'),
    (v_ws_id, 'Payment Reminder', 'payment_reminder',
     'Invoice & Payment Follow-Up — {{event_name}} ({{company}})',
     E'Hi {{contact_name}},\n\nHope you are doing well. This is a friendly reminder regarding the sponsorship contribution of {{amount}} for {{company}} ({{package}}) for {{event_name}}.\n\nPlease share the payment reference once processed so we can issue the receipt.\n\nThank you,\nSponsorship Team'),
    (v_ws_id, 'Post-Event Thank You', 'thank_you',
     'Thank you {{company}} for making {{event_name}} a success!',
     E'Hi {{contact_name}},\n\nOn behalf of the entire {{event_name}} team, thank you to {{company}} for partnering with us as {{package}}. We are compiling your post-event fulfilment report and impact metrics to share shortly.\n\nWe look forward to collaborating again next edition!\n\nWarm regards,\nSponsorship Team');

  RETURN v_ws_id;
END;
$$;

-- Snapshot package deliverables into a deal (immutable copy so package edits don't alter existing agreements)
CREATE OR REPLACE FUNCTION public.assign_package_to_deal(
  p_deal_id UUID,
  p_package_id UUID,
  p_replace_existing BOOLEAN DEFAULT FALSE
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ws_id UUID;
  v_event_date DATE;
  v_pkg_price NUMERIC(14, 2);
  v_role public.member_role;
  v_inserted INTEGER := 0;
BEGIN
  SELECT d.workspace_id, w.event_date
    INTO v_ws_id, v_event_date
    FROM public.deals d
    JOIN public.workspaces w ON w.id = d.workspace_id
   WHERE d.id = p_deal_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deal not found';
  END IF;

  SELECT role INTO v_role
    FROM public.members
   WHERE workspace_id = v_ws_id AND user_id = auth.uid();

  IF v_role IS NULL OR v_role = 'viewer' THEN
    RAISE EXCEPTION 'Insufficient permissions to assign package';
  END IF;

  SELECT price INTO v_pkg_price
    FROM public.packages
   WHERE id = p_package_id AND workspace_id = v_ws_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Package not found in this workspace';
  END IF;

  UPDATE public.deals
     SET package_id = p_package_id,
         amount_quoted = CASE WHEN amount_quoted = 0 THEN v_pkg_price ELSE amount_quoted END
   WHERE id = p_deal_id;

  IF p_replace_existing THEN
    DELETE FROM public.deal_deliverables
     WHERE deal_id = p_deal_id AND status = 'not_started';
  END IF;

  INSERT INTO public.deal_deliverables (
    workspace_id, deal_id, package_deliverable_id, title, description, category, quantity, due_date, status
  )
  SELECT
    v_ws_id,
    p_deal_id,
    pd.id,
    pd.title,
    pd.description,
    pd.category,
    pd.quantity,
    CASE WHEN v_event_date IS NOT NULL THEN (v_event_date + pd.due_offset_days) ELSE NULL END,
    'not_started'::public.deliverable_status
  FROM public.package_deliverables pd
  WHERE pd.package_id = p_package_id;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, entity_type, entity_id, new_values)
  VALUES (
    v_ws_id, auth.uid(), 'assign_package', 'deal', p_deal_id,
    jsonb_build_object('package_id', p_package_id, 'deliverables_created', v_inserted)
  );

  RETURN v_inserted;
END;
$$;

-- Accept an invitation securely by token
CREATE OR REPLACE FUNCTION public.accept_workspace_invitation(p_token TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_user_email TEXT;
  v_inv RECORD;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;

  SELECT * INTO v_inv
    FROM public.workspace_invitations
   WHERE token = p_token
     AND accepted_at IS NULL
     AND expires_at > now();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation is invalid or has expired';
  END IF;

  IF lower(trim(v_inv.email)) <> lower(trim(COALESCE(v_user_email, ''))) THEN
    RAISE EXCEPTION 'This invitation was issued to a different email address (%)', v_inv.email;
  END IF;

  INSERT INTO public.profiles (id, email, full_name)
  SELECT id, COALESCE(email, ''), COALESCE(raw_user_meta_data->>'full_name', split_part(COALESCE(email, 'User'), '@', 1))
    FROM auth.users WHERE id = v_user_id
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.members (user_id, workspace_id, role)
  VALUES (v_user_id, v_inv.workspace_id, v_inv.role)
  ON CONFLICT (user_id, workspace_id) DO UPDATE SET role = EXCLUDED.role;

  UPDATE public.workspace_invitations
     SET accepted_at = now()
   WHERE id = v_inv.id;

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, entity_type, entity_id, new_values)
  VALUES (
    v_inv.workspace_id, v_user_id, 'invitation_accepted', 'member', v_user_id,
    jsonb_build_object('role', v_inv.role, 'email', v_inv.email)
  );

  RETURN v_inv.workspace_id;
END;
$$;

-- Clone a workspace into a new event edition within the SAME organization (reusing companies/contacts, never copying old deals)
CREATE OR REPLACE FUNCTION public.clone_workspace_edition(
  p_source_workspace_id UUID,
  p_new_name TEXT,
  p_new_edition TEXT,
  p_new_event_date DATE DEFAULT NULL,
  p_new_event_end_date DATE DEFAULT NULL,
  p_new_target_amount NUMERIC DEFAULT NULL,
  p_clone_packages BOOLEAN DEFAULT TRUE,
  p_clone_templates BOOLEAN DEFAULT TRUE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_src RECORD;
  v_role public.member_role;
  v_new_ws_id UUID;
  v_pkg RECORD;
  v_new_pkg_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT role INTO v_role
    FROM public.members
   WHERE workspace_id = p_source_workspace_id AND user_id = v_user_id;

  IF v_role IS NULL OR v_role <> 'owner' THEN
    RAISE EXCEPTION 'Only workspace owners can clone a new edition';
  END IF;

  SELECT * INTO v_src FROM public.workspaces WHERE id = p_source_workspace_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Source workspace not found';
  END IF;

  INSERT INTO public.workspaces (
    organization_id, name, event_name, edition, event_date, event_end_date,
    sponsorship_target_amount, currency, description, logo_url, created_by
  )
  VALUES (
    v_src.organization_id,
    p_new_name,
    v_src.event_name,
    p_new_edition,
    p_new_event_date,
    p_new_event_end_date,
    COALESCE(p_new_target_amount, v_src.sponsorship_target_amount),
    v_src.currency,
    v_src.description,
    v_src.logo_url,
    v_user_id
  )
  RETURNING id INTO v_new_ws_id;

  INSERT INTO public.members (user_id, workspace_id, role)
  VALUES (v_user_id, v_new_ws_id, 'owner');

  INSERT INTO public.workspace_editions (
    organization_id, source_workspace_id, target_workspace_id, cloned_by, cloned_packages, cloned_templates
  )
  VALUES (
    v_src.organization_id, p_source_workspace_id, v_new_ws_id, v_user_id, p_clone_packages, p_clone_templates
  );

  IF p_clone_packages THEN
    FOR v_pkg IN SELECT * FROM public.packages WHERE workspace_id = p_source_workspace_id LOOP
      INSERT INTO public.packages (workspace_id, name, tier, price, description, custom_benefits, is_active, sort_order)
      VALUES (v_new_ws_id, v_pkg.name, v_pkg.tier, v_pkg.price, v_pkg.description, v_pkg.custom_benefits, v_pkg.is_active, v_pkg.sort_order)
      RETURNING id INTO v_new_pkg_id;

      INSERT INTO public.package_deliverables (package_id, title, description, category, quantity, due_offset_days)
      SELECT v_new_pkg_id, title, description, category, quantity, due_offset_days
        FROM public.package_deliverables
       WHERE package_id = v_pkg.id;
    END LOOP;
  END IF;

  IF p_clone_templates THEN
    INSERT INTO public.email_templates (workspace_id, name, subject, body, category)
    SELECT v_new_ws_id, name, subject, body, category
      FROM public.email_templates
     WHERE workspace_id = p_source_workspace_id;
  END IF;

  INSERT INTO public.audit_logs (workspace_id, actor_id, action, entity_type, entity_id, new_values)
  VALUES (
    v_new_ws_id, v_user_id, 'edition_cloned', 'workspace', v_new_ws_id,
    jsonb_build_object('source_workspace_id', p_source_workspace_id, 'edition', p_new_edition)
  );

  RETURN v_new_ws_id;
END;
$$;
