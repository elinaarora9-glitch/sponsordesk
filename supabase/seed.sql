-- supabase/seed.sql
-- ============================================================================
-- SPONSORDECK DEMO SEED DATA — DEVELOPMENT / DEMO ENVIRONMENTS ONLY
-- NEVER run this script in a production Supabase project with real accounts.
-- All seeded workspaces & organizations are explicitly tagged with is_demo = TRUE.
-- ============================================================================
-- Creates 4 demo auth users (password: "SponsorDeskDemo123!"):
--   1. owner@demo.sponsordesk.app   (Owner / Sponsorship Head — Aarav Mehta)
--   2. lead@demo.sponsordesk.app    (Lead — Diya Nair)
--   3. member@demo.sponsordesk.app  (Team Member — Rohan Kulkarni)
--   4. viewer@demo.sponsordesk.app  (Faculty Coordinator / Viewer — Prof. Meera Iyer)
-- Plus 1 university festival with 2 editions (AetherFest 2025 archived + AetherFest 2026 active),
-- 18 companies, 24 contacts, 14 active deals across all 8 stages, 4 historical 2025 deals,
-- 6 package tiers, partial/full/unpaid payments, 22 deliverables, and multi-date activities.

DO $$
DECLARE
  v_owner_uid  UUID := '11111111-1111-4111-8111-111111111101';
  v_lead_uid   UUID := '11111111-1111-4111-8111-111111111102';
  v_member_uid UUID := '11111111-1111-4111-8111-111111111103';
  v_viewer_uid UUID := '11111111-1111-4111-8111-111111111104';

  v_org_id     UUID := '22222222-2222-4222-8222-222222222201';
  v_ws_2025    UUID := '33333333-3333-4333-8333-333333332025';
  v_ws_2026    UUID := '33333333-3333-4333-8333-333333332026';

  v_m_owner    UUID := '44444444-4444-4444-8444-444444444401';
  v_m_lead     UUID := '44444444-4444-4444-8444-444444444402';
  v_m_member   UUID := '44444444-4444-4444-8444-444444444403';
  v_m_viewer   UUID := '44444444-4444-4444-8444-444444444404';

  v_pkg_title  UUID := '55555555-5555-4555-8555-555555555501';
  v_pkg_pow    UUID := '55555555-5555-4555-8555-555555555502';
  v_pkg_gold   UUID := '55555555-5555-4555-8555-555555555503';
  v_pkg_silver UUID := '55555555-5555-4555-8555-555555555504';
  v_pkg_assoc  UUID := '55555555-5555-4555-8555-555555555505';
  v_pkg_inkind UUID := '55555555-5555-4555-8555-555555555506';

  v_pw_hash    TEXT := crypt('SponsorDeskDemo123!', gen_salt('bf'));
BEGIN
  -- 1. Demo auth.users (idempotent)
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    (v_owner_uid,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner@demo.sponsordesk.app',  v_pw_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Aarav Mehta (Demo Owner)"}', now(), now()),
    (v_lead_uid,   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lead@demo.sponsordesk.app',   v_pw_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Diya Nair (Demo Lead)"}', now(), now()),
    (v_member_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'member@demo.sponsordesk.app', v_pw_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Rohan Kulkarni (Demo Member)"}', now(), now()),
    (v_viewer_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'viewer@demo.sponsordesk.app', v_pw_hash, now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Prof. Meera Iyer (Demo Faculty)"}', now(), now())
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (id, email, full_name) VALUES
    (v_owner_uid,  'owner@demo.sponsordesk.app',  'Aarav Mehta'),
    (v_lead_uid,   'lead@demo.sponsordesk.app',   'Diya Nair'),
    (v_member_uid, 'member@demo.sponsordesk.app', 'Rohan Kulkarni'),
    (v_viewer_uid, 'viewer@demo.sponsordesk.app', 'Prof. Meera Iyer')
  ON CONFLICT (id) DO NOTHING;

  -- 2. Demo Organization & Two Editions (2025 Archived + 2026 Active)
  INSERT INTO public.organizations (id, name, slug, created_by, is_demo)
  VALUES (v_org_id, 'AetherFest University Festival (DEMO)', 'aetherfest-demo', v_owner_uid, TRUE)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.workspaces (
    id, organization_id, name, event_name, edition, event_date, event_end_date,
    sponsorship_target_amount, currency, description, is_archived, is_demo, created_by
  ) VALUES
    (v_ws_2025, v_org_id, 'AetherFest 2025 [DEMO]', 'AetherFest', '2025', '2025-02-14', '2025-02-16', 1500000, 'INR', 'Previous edition archive for institutional memory.', TRUE, TRUE, v_owner_uid),
    (v_ws_2026, v_org_id, 'AetherFest 2026 [DEMO]', 'AetherFest', '2026', CURRENT_DATE + 45, CURRENT_DATE + 47, 2500000, 'INR', 'Annual flagship technical & cultural university festival (Demo Workspace).', FALSE, TRUE, v_owner_uid)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.workspace_editions (organization_id, source_workspace_id, target_workspace_id, cloned_by, cloned_packages, cloned_templates)
  VALUES (v_org_id, v_ws_2025, v_ws_2026, v_owner_uid, TRUE, TRUE)
  ON CONFLICT (target_workspace_id) DO NOTHING;

  -- 3. Team Members
  INSERT INTO public.members (id, user_id, workspace_id, role) VALUES
    (v_m_owner,  v_owner_uid,  v_ws_2026, 'owner'),
    (v_m_lead,   v_lead_uid,   v_ws_2026, 'lead'),
    (v_m_member, v_member_uid, v_ws_2026, 'member'),
    (v_m_viewer, v_viewer_uid, v_ws_2026, 'viewer')
  ON CONFLICT (user_id, workspace_id) DO NOTHING;

  INSERT INTO public.members (user_id, workspace_id, role) VALUES
    (v_owner_uid, v_ws_2025, 'owner'),
    (v_viewer_uid, v_ws_2025, 'viewer')
  ON CONFLICT (user_id, workspace_id) DO NOTHING;

  -- 4. Packages for 2026
  INSERT INTO public.packages (id, workspace_id, name, tier, price, description, custom_benefits, sort_order) VALUES
    (v_pkg_title,  v_ws_2026, 'Title Sponsor',       'title',      600000, 'Exclusive naming rights ("AetherFest 2026 Presented by ...") and keynote slot.', ARRAY['Naming rights on all collaterals', 'Main stage keynote (15 min)', 'Premium 6x4m stall'], 1),
    (v_pkg_pow,    v_ws_2026, 'Powered By Sponsor',  'powered_by', 350000, 'Co-headline placement across digital reach and pro-show stage.', ARRAY['Co-branding on main poster', 'VIP passes (10)', 'Dedicated activation zone'], 2),
    (v_pkg_gold,   v_ws_2026, 'Gold Sponsor',        'gold',       200000, 'High-visibility branding, exhibition booth, and social media reels.', ARRAY['3x3m exhibition stall', '2 Instagram reels + 4 stories', 'Website hero logo'], 3),
    (v_pkg_silver, v_ws_2026, 'Silver Sponsor',      'silver',     100000, 'Event branding, booth space, and stage acknowledgements.', ARRAY['2x2m booth', 'Logo on banners', '3 stage shoutouts'], 4),
    (v_pkg_assoc,  v_ws_2026, 'Associate Sponsor',   'associate',   50000, 'Logo visibility on event website, brochure, and standees.', ARRAY['Website footer logo', '2 standees at venue'], 5),
    (v_pkg_inkind, v_ws_2026, 'In-Kind Partner',     'in_kind',         0, 'Merchandise, beverage, cloud credits, or food partner.', ARRAY['Product sampling rights', 'Social media thank-you post'], 6)
  ON CONFLICT (id) DO NOTHING;

  -- Package Deliverable Templates
  INSERT INTO public.package_deliverables (package_id, title, description, category, quantity, due_offset_days) VALUES
    (v_pkg_title,  'Logo on main festival poster & hoardings', 'Primary top-center placement in vector format', 'Print & Offline', 1, -21),
    (v_pkg_title,  'Homepage hero logo & sponsor spotlight',   'Featured banner with click-through URL',        'Digital',         1, -25),
    (v_pkg_title,  'Instagram dedicated announcement reel',    '60-second collaborative reel',                  'Social Media',    2, -14),
    (v_pkg_title,  'Premium 6x4m main plaza stall',            'Power supply, 2 tables, backdrop truss',        'On-Ground',       1, -1),
    (v_pkg_title,  'Main stage keynote & emcee mentions',      'Opening ceremony address + 6 shoutouts',        'Stage',           6, 0),
    (v_pkg_gold,   'Logo on main poster & campus banners',     'Gold tier row placement',                       'Print & Offline', 1, -18),
    (v_pkg_gold,   'Event website Gold partner section',       'Logo + 50-word company blurb',                  'Digital',         1, -20),
    (v_pkg_gold,   'Instagram promotional post & stories',     '1 carousel post + 3 countdown stories',         'Social Media',    4, -10),
    (v_pkg_gold,   'Physical exhibition stall (3x3m)',         'High-footfall central walkway',                 'On-Ground',       1, -1),
    (v_pkg_silver, 'Banner placement near auditorium',         '2 standees provided by sponsor',                'Print & Offline', 2, -2),
    (v_pkg_silver, 'Stage acknowledgement during hackathon',   'Emcee mention before finals',                   'Stage',           3, 0),
    (v_pkg_inkind, 'On-ground product sampling desk',          'Sampling during peak afternoon hours',          'On-Ground',       1, 0);

  -- 5. 18 Realistic Companies (Org-scoped)
  INSERT INTO public.companies (id, organization_id, name, normalized_name, industry, website, city, country, company_size, tags, source, notes, created_by) VALUES
    ('66666666-6666-4666-8666-666666666601', v_org_id, 'PayGrid Technologies Pvt Ltd', 'paygrid technologies', 'FinTech', 'https://paygrid.in', 'Bengaluru', 'India', '501-1000', ARRAY['Returning', 'High Budget', 'Tech'], 'Past Edition', 'Title sponsor candidate; loved developer hackathon footfall in 2025.', v_owner_uid),
    ('66666666-6666-4666-8666-666666666602', v_org_id, 'CloudNova Systems', 'cloudnova systems', 'Cloud & DevTools', 'https://cloudnova.io', 'Hyderabad', 'India', '201-500', ARRAY['Returning', 'Hackathon'], 'Past Edition', 'Prefers technical workshop + developer credits bundle.', v_owner_uid),
    ('66666666-6666-4666-8666-666666666603', v_org_id, 'VoltSip Beverages', 'voltsip beverages', 'Food & Beverage', 'https://voltsip.com', 'Mumbai', 'India', '51-200', ARRAY['Returning', 'On-Ground'], 'Past Edition', 'Strong interest in sampling + pro-show stage branding.', v_lead_uid),
    ('66666666-6666-4666-8666-666666666604', v_org_id, 'LearnStack Academy', 'learnstack academy', 'EdTech', 'https://learnstack.in', 'Pune', 'India', '51-200', ARRAY['Student Audience'], 'Alumni Referral', 'Looking for campus ambassador signups.', v_lead_uid),
    ('66666666-6666-4666-8666-666666666605', v_org_id, 'FinBridge Bank', 'finbridge bank', 'Banking', 'https://finbridgebank.in', 'Mumbai', 'India', '1000+', ARRAY['High Budget', 'Youth Card'], 'Cold Outreach', 'Promoting zero-balance student debit card.', v_owner_uid),
    ('66666666-6666-4666-8666-666666666606', v_org_id, 'PixelForge Gaming', 'pixelforge gaming', 'Gaming & Esports', 'https://pixelforge.gg', 'Bengaluru', 'India', '51-200', ARRAY['Esports', 'Returning'], 'Past Edition', 'Co-hosted Valorant tournament in 2025.', v_member_uid),
    ('66666666-6666-4666-8666-666666666607', v_org_id, 'UrbanRide Mobility', 'urbanride mobility', 'Mobility', 'https://urbanride.in', 'Delhi NCR', 'India', '201-500', ARRAY['Campus Transit'], 'Inbound', 'Interested in EV scooter showcase booth.', v_member_uid),
    ('66666666-6666-4666-8666-666666666608', v_org_id, 'CodeCraft AI Labs', 'codecraft ai labs', 'AI & SaaS', 'https://codecraft.ai', 'Bengaluru', 'India', '11-50', ARRAY['Hackathon', 'Recruiting'], 'LinkedIn Research', 'Wants resume book + judging panel seat.', v_lead_uid),
    ('66666666-6666-4666-8666-666666666609', v_org_id, 'BrewBox Coffee Co', 'brewbox coffee', 'Food & Beverage', 'https://brewboxcoffee.in', 'Bengaluru', 'India', '11-50', ARRAY['In-Kind', 'Food Stall'], 'Campus Vendor', 'Can supply 1,500 cold brew cans in-kind.', v_member_uid),
    ('66666666-6666-4666-8666-666666666610', v_org_id, 'ThreadLine Streetwear', 'threadline streetwear', 'Apparel', 'https://threadline.store', 'Mumbai', 'India', '51-200', ARRAY['Merchandise', 'Cultural'], 'Instagram DM', 'Official festival hoodie co-branding opportunity.', v_lead_uid),
    ('66666666-6666-4666-8666-666666666611', v_org_id, 'SonicWave Audio', 'sonicwave audio', 'Consumer Electronics', 'https://sonicwave.in', 'Gurugram', 'India', '201-500', ARRAY['Pro-Show', 'Giveaways'], 'Alumni Referral', 'Interested in headphones giveaway during music night.', v_owner_uid),
    ('66666666-6666-4666-8666-666666666612', v_org_id, 'DataPulse Analytics', 'datapulse analytics', 'Enterprise SaaS', 'https://datapulse.io', 'Chennai', 'India', '201-500', ARRAY['Case Study'], 'Cold Outreach', 'Sponsoring Data Science competition track.', v_member_uid),
    ('66666666-6666-4666-8666-666666666613', v_org_id, 'QuickBite Delivery', 'quickbite delivery', 'Food Tech', 'https://quickbite.app', 'Bengaluru', 'India', '501-1000', ARRAY['Coupons', 'Food Court'], 'Cold Outreach', 'Requested audience footfall breakdown.', v_lead_uid),
    ('66666666-6666-4666-8666-666666666614', v_org_id, 'NextGen Robotics', 'nextgen robotics', 'Hardware', 'https://nextgenrobotics.in', 'Pune', 'India', '51-200', ARRAY['Robowars'], 'Faculty Contact', 'Hardware kits + cash prize pool.', v_member_uid),
    ('66666666-6666-4666-8666-666666666615', v_org_id, 'GreenLeaf Skincare', 'greenleaf skincare', 'D2C Consumer', 'https://greenleafskin.in', 'Mumbai', 'India', '51-200', ARRAY['Goodie Bags'], 'Cold Outreach', 'Goodie bag sampling + fashion show sponsor.', v_lead_uid),
    ('66666666-6666-4666-8666-666666666616', v_org_id, 'SecureVault Cyber', 'securevault cyber', 'Cybersecurity', 'https://securevault.sec', 'Hyderabad', 'India', '51-200', ARRAY['CTF'], 'Alumni Referral', 'Capture-the-Flag challenge partner.', v_member_uid),
    ('66666666-6666-4666-8666-666666666617', v_org_id, 'PeakFit Nutrition', 'peakfit nutrition', 'Health & Wellness', 'https://peakfit.in', 'Delhi NCR', 'India', '51-200', ARRAY['Sports'], 'Cold Outreach', 'Declined 2026 due to Q1 budget freeze.', v_member_uid),
    ('66666666-6666-4666-8666-666666666618', v_org_id, 'OrbitCloud Hosting', 'orbitcloud hosting', 'Cloud & DevTools', 'https://orbitcloud.dev', 'Bengaluru', 'India', '11-50', ARRAY['Hackathon', 'In-Kind'], 'Inbound', 'Offering hosting vouchers for all teams.', v_lead_uid)
  ON CONFLICT (id) DO NOTHING;

  -- Link companies to active 2026 workspace
  INSERT INTO public.workspace_companies (workspace_id, company_id)
  SELECT v_ws_2026, id FROM public.companies WHERE organization_id = v_org_id
  ON CONFLICT (workspace_id, company_id) DO NOTHING;

  -- 6. Contacts
  INSERT INTO public.contacts (id, organization_id, company_id, name, designation, department, email, phone, linkedin_url, source, verification_status, created_by) VALUES
    ('77777777-7777-4777-8777-777777777701', v_org_id, '66666666-6666-4666-8666-666666666601', 'Neha Kapoor',     'VP Brand Marketing',       'Marketing',    'neha.kapoor@paygrid.in',     '+91 98201 11001', 'https://linkedin.com/in/nehakapoor-demo',     'Past Edition',    'verified',   v_owner_uid),
    ('77777777-7777-4777-8777-777777777702', v_org_id, '66666666-6666-4666-8666-666666666601', 'Siddharth Rao',   'Campus Partnerships Lead', 'Partnerships', 'siddharth.r@paygrid.in',     '+91 98201 11002', 'https://linkedin.com/in/siddharthrao-demo',   'Past Edition',    'verified',   v_owner_uid),
    ('77777777-7777-4777-8777-777777777703', v_org_id, '66666666-6666-4666-8666-666666666602', 'Vikram Deshmukh', 'Head of Developer Relations','DevRel',     'vikram@cloudnova.io',        '+91 98450 22001', 'https://linkedin.com/in/vikramd-demo',        'Past Edition',    'verified',   v_owner_uid),
    ('77777777-7777-4777-8777-777777777704', v_org_id, '66666666-6666-4666-8666-666666666603', 'Ananya Sharma',   'Brand Manager',            'Marketing',    'ananya@voltsip.com',         '+91 98204 33001', 'https://linkedin.com/in/ananyasharma-demo',   'Past Edition',    'verified',   v_lead_uid),
    ('77777777-7777-4777-8777-777777777705', v_org_id, '66666666-6666-4666-8666-666666666604', 'Karan Malhotra',  'Growth Lead',              'Growth',       'karan@learnstack.in',        '+91 98111 44001', NULL,                                          'Alumni Referral', 'verified',   v_lead_uid),
    ('77777777-7777-4777-8777-777777777706', v_org_id, '66666666-6666-4666-8666-666666666605', 'Rajeshwari Menon','AVP Youth Banking',        'Retail',       'r.menon@finbridgebank.in',   '+91 98200 55001', 'https://linkedin.com/in/rmenon-demo',         'Cold Outreach',   'verified',   v_owner_uid),
    ('77777777-7777-4777-8777-777777777707', v_org_id, '66666666-6666-4666-8666-666666666606', 'Kabir Verma',     'Esports Community Manager','Community',    'kabir@pixelforge.gg',        '+91 99001 66001', NULL,                                          'Past Edition',    'verified',   v_member_uid),
    ('77777777-7777-4777-8777-777777777708', v_org_id, '66666666-6666-4666-8666-666666666607', 'Priya Nair',      'Regional Marketing Lead',  'Marketing',    'priya.nair@urbanride.in',    '+91 98102 77001', NULL,                                          'Inbound',         'verified',   v_member_uid),
    ('77777777-7777-4777-8777-777777777709', v_org_id, '66666666-6666-4666-8666-666666666608', 'Arjun Subramanian','Co-Founder & CTO',        'Leadership',   'arjun@codecraft.ai',         '+91 98451 88001', 'https://linkedin.com/in/arjunsub-demo',       'LinkedIn',        'verified',   v_lead_uid),
    ('77777777-7777-4777-8777-777777777710', v_org_id, '66666666-6666-4666-8666-666666666609', 'Tara Bhatia',     'Founder',                  'Operations',   'tara@brewboxcoffee.in',      '+91 98452 99001', NULL,                                          'Campus Vendor',   'verified',   v_member_uid),
    ('77777777-7777-4777-8777-777777777711', v_org_id, '66666666-6666-4666-8666-666666666610', 'Devansh Joshi',   'Partnerships Manager',     'Brand',        'devansh@threadline.store',   '+91 98209 10101', NULL,                                          'Instagram',       'unverified', v_lead_uid),
    ('77777777-7777-4777-8777-777777777712', v_org_id, '66666666-6666-4666-8666-666666666611', 'Meghna Roy',      'Events & Experiential Lead','Marketing',   'meghna.roy@sonicwave.in',    '+91 98105 11101', NULL,                                          'Alumni Referral', 'verified',   v_owner_uid),
    ('77777777-7777-4777-8777-777777777713', v_org_id, '66666666-6666-4666-8666-666666666612', 'Harshvardhan S.', 'Talent Acquisition Lead',  'People',       'harsh@datapulse.io',         '+91 98400 12101', NULL,                                          'Cold Outreach',   'unverified', v_member_uid),
    ('77777777-7777-4777-8777-777777777714', v_org_id, '66666666-6666-4666-8666-666666666613', 'Sneha Agarwal',   'City Growth Manager',      'Growth',       'sneha@quickbite.app',        '+91 98455 13101', NULL,                                          'Cold Outreach',   'verified',   v_lead_uid),
    ('77777777-7777-4777-8777-777777777715', v_org_id, '66666666-6666-4666-8666-666666666614', 'Pranav Kulkarni', 'Product Director',         'Hardware',     'pranav@nextgenrobotics.in',  '+91 98220 14101', NULL,                                          'Faculty Contact', 'verified',   v_member_uid),
    ('77777777-7777-4777-8777-777777777716', v_org_id, '66666666-6666-4666-8666-666666666615', 'Ishita Banerjee', 'Brand Partnerships',       'Marketing',    'ishita@greenleafskin.in',    '+91 98207 15101', NULL,                                          'Cold Outreach',   'unverified', v_lead_uid),
    ('77777777-7777-4777-8777-777777777717', v_org_id, '66666666-6666-4666-8666-666666666616', 'Nikhil Menon',    'Security Evangelist',      'Engineering',  'nikhil@securevault.sec',     '+91 98490 16101', NULL,                                          'Alumni Referral', 'verified',   v_member_uid),
    ('77777777-7777-4777-8777-777777777718', v_org_id, '66666666-6666-4666-8666-666666666617', 'Ritu Choudhary',  'Marketing Manager',        'Marketing',    'ritu@peakfit.in',            '+91 98112 17101', NULL,                                          'Cold Outreach',   'verified',   v_member_uid)
  ON CONFLICT (id) DO NOTHING;

  -- 7. Historical 2025 Deals (so PayGrid, CloudNova, VoltSip, PixelForge show "Previously Sponsored")
  INSERT INTO public.deals (id, workspace_id, company_id, primary_contact_id, sales_stage, amount_quoted, amount_negotiated, amount_confirmed, payment_status, notes) VALUES
    ('88888888-8888-4888-8888-888888882001', v_ws_2025, '66666666-6666-4666-8666-666666666601', '77777777-7777-4777-8777-777777777701', 'won', 500000, 475000, 475000, 'paid', '2025 Title Sponsor — very satisfied with hackathon turnout.'),
    ('88888888-8888-4888-8888-888888882002', v_ws_2025, '66666666-6666-4666-8666-666666666602', '77777777-7777-4777-8777-777777777703', 'won', 250000, 225000, 225000, 'paid', '2025 Gold Sponsor — loved workshop session.'),
    ('88888888-8888-4888-8888-888888882003', v_ws_2025, '66666666-6666-4666-8666-666666666603', '77777777-7777-4777-8777-777777777704', 'won', 150000, 150000, 150000, 'paid', '2025 Beverage Partner.'),
    ('88888888-8888-4888-8888-888888882004', v_ws_2025, '66666666-6666-4666-8666-666666666606', '77777777-7777-4777-8777-777777777707', 'won', 100000,  85000,  85000, 'paid', '2025 Esports Partner.')
  ON CONFLICT (id) DO NOTHING;

  -- 8. 14 Active 2026 Deals across all 8 pipeline stages
  INSERT INTO public.deals (
    id, workspace_id, company_id, primary_contact_id, owner_member_id, package_id,
    sales_stage, stage_order, amount_quoted, amount_negotiated, amount_confirmed,
    payment_status, next_followup_date, next_action, priority, expected_close_date,
    loss_reason, last_activity_at, unanswered_outreach_count, notes, created_by
  ) VALUES
    -- WON (4 deals)
    ('88888888-8888-4888-8888-888888888801', v_ws_2026, '66666666-6666-4666-8666-666666666601', '77777777-7777-4777-8777-777777777701', v_m_owner,  v_pkg_title,  'won', 1, 600000, 575000, 575000, 'partial', CURRENT_DATE + 3,  'Collect second tranche invoice UTR',     'high',   CURRENT_DATE - 10, NULL, now() - interval '2 days',  0, 'Signed MoU for Title Sponsorship; 50% advance received.', v_owner_uid),
    ('88888888-8888-4888-8888-888888888802', v_ws_2026, '66666666-6666-4666-8666-666666666602', '77777777-7777-4777-8777-777777777703', v_m_owner,  v_pkg_pow,    'won', 2, 350000, 325000, 325000, 'paid',    CURRENT_DATE + 7,  'Finalize workshop speaker schedule',     'high',   CURRENT_DATE - 14, NULL, now() - interval '1 day',   0, 'Full payment received via NEFT.', v_owner_uid),
    ('88888888-8888-4888-8888-888888888803', v_ws_2026, '66666666-6666-4666-8666-666666666603', '77777777-7777-4777-8777-777777777704', v_m_lead,   v_pkg_gold,   'won', 3, 200000, 190000, 190000, 'partial', CURRENT_DATE,      'Confirm cold-storage logistics & balance','high',  CURRENT_DATE - 5,  NULL, now() - interval '3 days',  0, 'First instalment cleared; awaiting final 90k.', v_lead_uid),
    ('88888888-8888-4888-8888-888888888804', v_ws_2026, '66666666-6666-4666-8666-666666666606', '77777777-7777-4777-8777-777777777707', v_m_member, v_pkg_silver, 'won', 4, 100000, 100000, 100000, 'unpaid',  CURRENT_DATE - 2,  'Follow up on pending invoice payment',   'urgent', CURRENT_DATE - 3,  NULL, now() - interval '5 days',  1, 'MoU signed; finance team processing vendor onboarding.', v_member_uid),

    -- NEGOTIATING (2 deals)
    ('88888888-8888-4888-8888-888888888805', v_ws_2026, '66666666-6666-4666-8666-666666666605', '77777777-7777-4777-8777-777777777706', v_m_owner,  v_pkg_pow,    'negotiating', 1, 350000, 300000, 0, 'unpaid', CURRENT_DATE - 1, 'Send revised deliverable list for Youth Card booth', 'urgent', CURRENT_DATE + 5, NULL, now() - interval '4 days', 0, 'High-value banking prospect; negotiating exclusivity clause.', v_owner_uid),
    ('88888888-8888-4888-8888-888888888806', v_ws_2026, '66666666-6666-4666-8666-666666666611', '77777777-7777-4777-8777-777777777712', v_m_lead,   v_pkg_gold,   'negotiating', 2, 200000, 175000, 0, 'unpaid', CURRENT_DATE,     'Review pro-show branding mockup on call',            'high',   CURRENT_DATE + 6, NULL, now() - interval '1 day',  0, 'Wants 1.5L cash + 50k headphone giveaways.', v_lead_uid),

    -- MEETING SCHEDULED (2 deals)
    ('88888888-8888-4888-8888-888888888807', v_ws_2026, '66666666-6666-4666-8666-666666666608', '77777777-7777-4777-8777-777777777709', v_m_lead,   v_pkg_gold,   'meeting_scheduled', 1, 200000, 0, 0, 'unpaid', CURRENT_DATE + 1, 'Pitch hackathon judging + recruiting add-on', 'high',   CURRENT_DATE + 12, NULL, now() - interval '2 days', 0, 'Zoom call locked with CTO.', v_lead_uid),
    ('88888888-8888-4888-8888-888888888808', v_ws_2026, '66666666-6666-4666-8666-666666666604', '77777777-7777-4777-8777-777777777705', v_m_member, v_pkg_silver, 'meeting_scheduled', 2, 100000, 0, 0, 'unpaid', CURRENT_DATE,     'Present student demographics deck',            'medium', CURRENT_DATE + 14, NULL, now() - interval '3 days', 0, 'Alumni intro worked smoothly.', v_member_uid),

    -- REPLIED (1 deal)
    ('88888888-8888-4888-8888-888888888809', v_ws_2026, '66666666-6666-4666-8666-666666666613', '77777777-7777-4777-8777-777777777714', v_m_lead,   v_pkg_silver, 'replied', 1, 100000, 0, 0, 'unpaid', CURRENT_DATE + 2, 'Share food-court footfall metrics', 'medium', CURRENT_DATE + 18, NULL, now() - interval '2 days', 0, 'Asked for expected 3-day attendance numbers.', v_lead_uid),

    -- CONTACTED (2 deals — one idle 9 days & repeated unanswered outreach)
    ('88888888-8888-4888-8888-888888888810', v_ws_2026, '66666666-6666-4666-8666-666666666607', '77777777-7777-4777-8777-777777777708', v_m_member, v_pkg_silver, 'contacted', 1, 100000, 0, 0, 'unpaid', CURRENT_DATE - 3, 'Try WhatsApp / phone follow-up', 'medium', CURRENT_DATE + 20, NULL, now() - interval '9 days', 3, 'Sent 3 emails; no reply yet.', v_member_uid),
    ('88888888-8888-4888-8888-888888888811', v_ws_2026, '66666666-6666-4666-8666-666666666614', '77777777-7777-4777-8777-777777777715', v_m_member, v_pkg_assoc,  'contacted', 2,  50000, 0, 0, 'unpaid', CURRENT_DATE + 4, 'Follow up on Robowars prize pool', 'low', CURRENT_DATE + 22, NULL, now() - interval '2 days', 1, 'Faculty intro email sent.', v_member_uid),

    -- RESEARCHING (1 deal)
    ('88888888-8888-4888-8888-888888888812', v_ws_2026, '66666666-6666-4666-8666-666666666610', '77777777-7777-4777-8777-777777777711', v_m_lead,   v_pkg_assoc,  'researching', 1, 50000, 0, 0, 'unpaid', NULL, 'Verify brand manager email & prepare merch mockup', 'low', NULL, NULL, now() - interval '8 days', 0, 'No follow-up scheduled yet.', v_lead_uid),

    -- PROSPECT (1 deal)
    ('88888888-8888-4888-8888-888888888813', v_ws_2026, '66666666-6666-4666-8666-666666666609', '77777777-7777-4777-8777-777777777710', v_m_member, v_pkg_inkind, 'prospect', 1, 0, 0, 0, 'unpaid', CURRENT_DATE + 5, 'Send initial in-kind sampling proposal', 'low', NULL, NULL, now() - interval '1 day', 0, 'In-kind cold brew partner candidate.', v_member_uid),

    -- LOST (1 deal)
    ('88888888-8888-4888-8888-888888888814', v_ws_2026, '66666666-6666-4666-8666-666666666617', '77777777-7777-4777-8777-777777777718', v_m_member, v_pkg_assoc,  'lost', 1, 50000, 40000, 0, 'unpaid', NULL, NULL, 'low', NULL, 'Q1 marketing budget frozen until April', now() - interval '6 days', 0, 'Keep warm for 2027 edition.', v_member_uid)
  ON CONFLICT (id) DO NOTHING;

  -- 9. Payments (trigger automatically syncs deals.payment_status)
  INSERT INTO public.payments (id, workspace_id, deal_id, amount, payment_date, payment_method, reference_number, status, notes, recorded_by) VALUES
    ('99999999-9999-4999-8999-999999999901', v_ws_2026, '88888888-8888-4888-8888-888888888801', 300000, CURRENT_DATE - 8,  'RTGS', 'UTR2026PG00192', 'confirmed', 'First tranche (52%) received on MoU signing', v_owner_uid),
    ('99999999-9999-4999-8999-999999999902', v_ws_2026, '88888888-8888-4888-8888-888888888802', 325000, CURRENT_DATE - 11, 'NEFT', 'NEFT2026CN8810', 'confirmed', '100% lump sum cleared', v_owner_uid),
    ('99999999-9999-4999-8999-999999999903', v_ws_2026, '88888888-8888-4888-8888-888888888803', 100000, CURRENT_DATE - 4,  'NEFT', 'NEFT2026VS4402', 'confirmed', 'Advance instalment; ₹90,000 balance due before event', v_lead_uid)
  ON CONFLICT (id) DO NOTHING;

  -- 10. 20+ Deal Deliverables across Won Deals
  INSERT INTO public.deal_deliverables (workspace_id, deal_id, title, description, category, quantity, status, owner_member_id, due_date, completed_at, proof_url) VALUES
    -- PayGrid (Title) — 6 deliverables
    (v_ws_2026, '88888888-8888-4888-8888-888888888801', 'Vector logo collected & verified',          'High-res SVG & monochrome versions',      'Digital',         1, 'completed',         v_m_owner,  CURRENT_DATE - 5,  now() - interval '6 days', 'https://example.com/proofs/paygrid-logo'),
    (v_ws_2026, '88888888-8888-4888-8888-888888888801', 'Homepage hero banner live',                 'Presented by PayGrid badge in header',    'Digital',         1, 'completed',         v_m_lead,   CURRENT_DATE - 2,  now() - interval '3 days', 'https://example.com/proofs/paygrid-web'),
    (v_ws_2026, '88888888-8888-4888-8888-888888888801', 'Main poster & campus hoarding print proof', 'Needs PayGrid brand team sign-off',       'Print & Offline', 1, 'awaiting_approval', v_m_lead,   CURRENT_DATE + 5,  NULL, NULL),
    (v_ws_2026, '88888888-8888-4888-8888-888888888801', 'Instagram Title Sponsor announcement reel', 'Draft edit in progress',                  'Social Media',    1, 'in_progress',       v_m_member, CURRENT_DATE + 8,  NULL, NULL),
    (v_ws_2026, '88888888-8888-4888-8888-888888888801', '6x4m main plaza stall fabrication',         'Backdrop truss + dedicated 15A power',    'On-Ground',       1, 'not_started',       v_m_member, CURRENT_DATE + 43, NULL, NULL),
    (v_ws_2026, '88888888-8888-4888-8888-888888888801', 'Opening ceremony keynote slot (15 min)',    'Confirm speaker bio from VP Marketing',   'Stage',           1, 'not_started',       v_m_owner,  CURRENT_DATE + 45, NULL, NULL),

    -- CloudNova (Powered By) — 5 deliverables
    (v_ws_2026, '88888888-8888-4888-8888-888888888802', 'Website Powered By co-branding',            'Header + hackathon page placement',       'Digital',         1, 'completed',         v_m_lead,   CURRENT_DATE - 4,  now() - interval '5 days', 'https://example.com/proofs/cloudnova-web'),
    (v_ws_2026, '88888888-8888-4888-8888-888888888802', 'Hackathon cloud credits voucher setup',     '₹10,000 credits per participating team',  'Digital',         1, 'completed',         v_m_owner,  CURRENT_DATE - 1,  now() - interval '1 day',  'https://example.com/proofs/cloudnova-vouchers'),
    (v_ws_2026, '88888888-8888-4888-8888-888888888802', 'Instagram co-branded hackathon carousel',   'Scheduled for Friday 6 PM',               'Social Media',    1, 'in_progress',       v_m_member, CURRENT_DATE + 3,  NULL, NULL),
    (v_ws_2026, '88888888-8888-4888-8888-888888888802', 'DevRel technical workshop room booking',    'Auditorium B + projector test',           'On-Ground',       1, 'completed',         v_m_owner,  CURRENT_DATE + 10, now() - interval '2 days', NULL),
    (v_ws_2026, '88888888-8888-4888-8888-888888888802', 'VIP passes issued (10x)',                   'Physical lanyards for CloudNova team',    'On-Ground',      10, 'not_started',       v_m_member, CURRENT_DATE + 40, NULL, NULL),

    -- VoltSip (Gold) — 5 deliverables (1 overdue, 1 blocked)
    (v_ws_2026, '88888888-8888-4888-8888-888888888803', 'Website Gold sponsor tile',                 'Logo & link active',                      'Digital',         1, 'completed',         v_m_lead,   CURRENT_DATE - 3,  now() - interval '3 days', 'https://example.com/proofs/voltsip-web'),
    (v_ws_2026, '88888888-8888-4888-8888-888888888803', 'Campus chiller & power approval',           'Blocked pending campus estate clearance', 'On-Ground',       1, 'blocked',           v_m_member, CURRENT_DATE - 1,  NULL, NULL),
    (v_ws_2026, '88888888-8888-4888-8888-888888888803', 'Instagram story countdown mentions (4x)',   'Waiting for product shot pack',           'Social Media',    4, 'in_progress',       v_m_lead,   CURRENT_DATE + 7,  NULL, NULL),
    (v_ws_2026, '88888888-8888-4888-8888-888888888803', 'Main poster Gold row logo placement',       'Included in v2 layout',                   'Print & Offline', 1, 'awaiting_approval', v_m_lead,   CURRENT_DATE + 4,  NULL, NULL),
    (v_ws_2026, '88888888-8888-4888-8888-888888888803', '3x3m beverage sampling stall',              'Central walkway corner plot',             'On-Ground',       1, 'not_started',       v_m_member, CURRENT_DATE + 44, NULL, NULL),

    -- PixelForge (Silver) — 4 deliverables (1 overdue)
    (v_ws_2026, '88888888-8888-4888-8888-888888888804', 'Esports bracket poster co-branding',        'Needs updated PixelForge emblem',         'Print & Offline', 1, 'in_progress',       v_m_member, CURRENT_DATE - 2,  NULL, NULL),
    (v_ws_2026, '88888888-8888-4888-8888-888888888804', 'Gaming arena standee placement (2x)',       'Entry & main arena stage',                'Print & Offline', 2, 'not_started',       v_m_member, CURRENT_DATE + 43, NULL, NULL),
    (v_ws_2026, '88888888-8888-4888-8888-888888888804', 'Stage shoutouts during Valorant finals',    '3 emcee mentions',                        'Stage',           3, 'not_started',       v_m_member, CURRENT_DATE + 46, NULL, NULL),
    (v_ws_2026, '88888888-8888-4888-8888-888888888804', 'Website Silver partner listing',            'Published on sponsors page',              'Digital',         1, 'completed',         v_m_lead,   CURRENT_DATE - 1,  now() - interval '1 day',  'https://example.com/proofs/pixelforge-web');

  -- 11. Activities across dates
  INSERT INTO public.activities (workspace_id, deal_id, company_id, contact_id, created_by, activity_type, summary, activity_date, sponsor_responded) VALUES
    (v_ws_2026, '88888888-8888-4888-8888-888888888801', '66666666-6666-4666-8666-666666666601', '77777777-7777-4777-8777-777777777701', v_owner_uid,  'payment',       'Recorded ₹3,00,000 first tranche payment (UTR2026PG00192).', now() - interval '8 days', TRUE),
    (v_ws_2026, '88888888-8888-4888-8888-888888888801', '66666666-6666-4666-8666-666666666601', '77777777-7777-4777-8777-777777777702', v_owner_uid,  'call',          'Aligned with Siddharth on poster sign-off timeline and keynote speaker.', now() - interval '2 days', TRUE),
    (v_ws_2026, '88888888-8888-4888-8888-888888888802', '66666666-6666-4666-8666-666666666602', '77777777-7777-4777-8777-777777777703', v_owner_uid,  'meeting',       'Confirmed workshop topic: Building Resilient Cloud APIs.', now() - interval '1 day', TRUE),
    (v_ws_2026, '88888888-8888-4888-8888-888888888805', '66666666-6666-4666-8666-666666666605', '77777777-7777-4777-8777-777777777706', v_owner_uid,  'meeting',       'Negotiated ₹3,00,000 Powered By offer; bank requested category exclusivity.', now() - interval '4 days', TRUE),
    (v_ws_2026, '88888888-8888-4888-8888-888888888806', '66666666-6666-4666-8666-666666666611', '77777777-7777-4777-8777-777777777712', v_lead_uid,   'call',          'Meghna approved pro-show stage branding concept; reviewing final split.', now() - interval '1 day', TRUE),
    (v_ws_2026, '88888888-8888-4888-8888-888888888807', '66666666-6666-4666-8666-666666666608', '77777777-7777-4777-8777-777777777709', v_lead_uid,   'email',         'Sent calendar invite + hackathon sponsorship brochure to Arjun.', now() - interval '2 days', TRUE),
    (v_ws_2026, '88888888-8888-4888-8888-888888888803', '66666666-6666-4666-8666-666666666603', '77777777-7777-4777-8777-777777777704', v_lead_uid,   'whatsapp',      'Shared booth floor plan with Ananya for chiller placement.', now() - interval '3 days', TRUE),
    (v_ws_2026, '88888888-8888-4888-8888-888888888810', '66666666-6666-4666-8666-666666666607', '77777777-7777-4777-8777-777777777708', v_member_uid, 'email',         'Third follow-up email sent to UrbanRide marketing team; awaiting reply.', now() - interval '9 days', FALSE),
    (v_ws_2026, '88888888-8888-4888-8888-888888888804', '66666666-6666-4666-8666-666666666606', '77777777-7777-4777-8777-777777777707', v_member_uid, 'status_change', 'Moved deal from Negotiating to Won after signed MoU.', now() - interval '5 days', TRUE),
    (v_ws_2026, '88888888-8888-4888-8888-888888888814', '66666666-6666-4666-8666-666666666617', '77777777-7777-4777-8777-777777777718', v_member_uid, 'status_change', 'Marked Lost: Q1 marketing budget frozen until April.', now() - interval '6 days', TRUE);
END $$;
