# SponsorDesk

**The operating system for event sponsorship management.**

SponsorDesk is a multi-tenant B2B SaaS application built for college festivals, university societies, conferences, and event teams to manage their sponsorship lifecycle from prospect discovery to final deliverable fulfilment.

---

## Implemented Scope (Phase 1 — Functional MVP)

- **Authentication & Multi-Tenant Workspaces**: Email/password Supabase Auth (PKCE cookies), event workspace creation with starter packages & email templates, and workspace switching.
- **Role-Based Access Control (Frontend + PostgreSQL RLS)**: `owner`, `lead`, `member`, and read-only `viewer` (Faculty Coordinator) enforced on every workspace-scoped table and storage bucket.
- **Team Invitations**: Role-scoped invite links (`/invite/[token]`), role updates, and member removal.
- **Company & Contact Directory**: Organization-scoped company records reusable across event editions (`Previously Sponsored` badge), multiple contacts per company, plain-text LinkedIn references (zero scraping), and full company profile history.
- **8-Step CSV Import Wizard & CSV Exports**: Upload → Preview → Auto-mapped Columns → Validation & 3-signal Duplicate Detection (`normalized_name`, `domain`, `contact_email`) → Mandatory Duplicate Review (never silently overwrites) → Import Summary, plus authenticated CSV exports for Companies, Contacts, Deals, Payments, Deliverables, and Activities.
- **Sponsorship Pipeline**: 8-stage drag-and-drop Kanban board (`@dnd-kit`) + Table view toggle, filters (team member, industry, stage, deal value), search, overdue follow-up highlights, and automatic stage-change logging without erasing payment/deliverable records.
- **Deal Workspace & Activity Timeline**: Financial summary (quoted, negotiated, confirmed, received, outstanding), quick interaction logger with follow-up scheduling presets, and chronological activity feed.
- **Executive Campaign Dashboard**: Real-time financial progress against target, pipeline conversion funnel, Today's Action Centre (Overdue, Due Today, Meetings, High Priority, Inactive 7d+), Team Performance table, and clickable Recent Activity feed.

---

## Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui (Radix UI), Lucide Icons, React Hook Form, Zod, `@dnd-kit`, PapaParse, `date-fns`, Sonner.
- **Backend**: Supabase (PostgreSQL, Auth, Storage, Row Level Security).
- **Testing**: Vitest (unit/domain tests) + multi-account RLS verification script (`tests/rls/verify-rls.ts`).

---

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:
   ```bash
   cp .env.example .env.local
   ```
   Required variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_URL` (e.g., `http://localhost:3000`)

   > Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser or prefix it with `NEXT_PUBLIC_`.

3. **Apply PostgreSQL migrations**
   Run the SQL migrations in order (`supabase/migrations/0001_extensions_and_enums.sql` through `0009_storage_buckets_and_policies.sql`) via Supabase CLI (`supabase db push`) or the Supabase SQL Editor.

4. **(Optional — Demo / Dev Only) Load Demo Seed Data**
   Run `supabase/seed.sql` **only in a local/development environment** (never in production). All demo workspaces are explicitly tagged with `is_demo = true` and show a Demo Data banner.
   Demo credentials (password `SponsorDeskDemo123!`):
   - Owner: `owner@demo.sponsordesk.app`
   - Lead: `lead@demo.sponsordesk.app`
   - Member: `member@demo.sponsordesk.app`
   - Viewer (Faculty): `viewer@demo.sponsordesk.app`

5. **Run the development server**
   ```bash
   npm run dev
   ```

---

## Verification & Tests

```bash
npm run typecheck   # Strict TypeScript check
npm run lint        # ESLint check
npm test            # Vitest domain, RBAC, normalization & financial unit tests
npm run build       # Production Next.js build verification
npm run test:rls    # Multi-account RLS test against a seeded Supabase instance
```
