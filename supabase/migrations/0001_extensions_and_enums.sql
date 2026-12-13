-- 0001_extensions_and_enums.sql
-- SponsorDesk: PostgreSQL extensions and domain enum types

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

DO $$ BEGIN
  CREATE TYPE public.member_role AS ENUM ('owner', 'lead', 'member', 'viewer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.sales_stage AS ENUM (
    'prospect',
    'researching',
    'contacted',
    'replied',
    'meeting_scheduled',
    'negotiating',
    'won',
    'lost'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_status AS ENUM ('unpaid', 'partial', 'paid', 'overdue');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_record_status AS ENUM ('pending', 'confirmed', 'failed', 'refunded');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.deal_priority AS ENUM ('low', 'medium', 'high', 'urgent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.deliverable_status AS ENUM (
    'not_started',
    'in_progress',
    'awaiting_approval',
    'completed',
    'blocked'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.activity_type AS ENUM (
    'call',
    'email',
    'meeting',
    'whatsapp',
    'note',
    'status_change',
    'payment',
    'deliverable_update'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.verification_status AS ENUM (
    'unverified',
    'verified',
    'bounced',
    'outdated'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
