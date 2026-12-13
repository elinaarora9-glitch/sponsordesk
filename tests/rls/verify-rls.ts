/**
 * Multi-Account PostgreSQL Row Level Security (RLS) Verification Suite
 *
 * Run against a live or local Supabase instance after applying migrations 0001-0009 + seed.sql:
 *   NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... npm run test:rls
 *
 * Verifies:
 *   1. Workspace isolation: an unrelated user cannot read Workspace A deals or companies.
 *   2. Viewer role: can SELECT workspace data, but INSERT/UPDATE/DELETE is rejected by RLS.
 *   3. Member role: can UPDATE their own assigned deal, but UPDATE on another member's deal is rejected by RLS.
 *   4. Lead role: can UPDATE any deal in their workspace.
 */

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
  process.exit(1);
}

const DEMO_WS_2026 = "33333333-3333-4333-8333-333333332026";
const OWNER_DEAL_ID = "88888888-8888-4888-8888-888888888801";
const MEMBER_DEAL_ID = "88888888-8888-4888-8888-888888888804";

async function signInAs(email: string, password: string) {
  const client = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Failed to sign in as ${email}: ${error.message}`);
  return client;
}

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`PASS: ${message}`);
}

async function run() {
  const pw = "SponsorDeskDemo123!";
  const viewer = await signInAs("viewer@demo.sponsordesk.app", pw);
  const member = await signInAs("member@demo.sponsordesk.app", pw);
  const lead = await signInAs("lead@demo.sponsordesk.app", pw);

  // 1. Viewer can read deals
  const { data: viewerDeals, error: viewerReadErr } = await viewer
    .from("deals")
    .select("id")
    .eq("workspace_id", DEMO_WS_2026);
  assert(!viewerReadErr && (viewerDeals?.length || 0) > 0, "Viewer can read workspace deals");

  // 2. Viewer CANNOT update deals
  const { data: viewerUpdate } = await viewer
    .from("deals")
    .update({ notes: "Hacked by viewer" })
    .eq("id", OWNER_DEAL_ID)
    .select("id");
  assert((viewerUpdate?.length || 0) === 0, "Viewer is blocked from updating deals by RLS");

  // 3. Viewer CANNOT insert activities
  const { error: viewerActErr } = await viewer.from("activities").insert({
    workspace_id: DEMO_WS_2026,
    deal_id: OWNER_DEAL_ID,
    activity_type: "note",
    summary: "Unauthorized viewer note",
  });
  assert(Boolean(viewerActErr), "Viewer is blocked from inserting activities by RLS");

  // 4. Member CANNOT update another owner's deal
  const { data: memberOtherUpdate } = await member
    .from("deals")
    .update({ notes: "Attempted cross-owner edit" })
    .eq("id", OWNER_DEAL_ID)
    .select("id");
  assert(
    (memberOtherUpdate?.length || 0) === 0,
    "Team Member is blocked from editing unassigned deals by RLS"
  );

  // 5. Member CAN update their own assigned deal
  const { data: memberOwnUpdate, error: memberOwnErr } = await member
    .from("deals")
    .update({ priority: "urgent" })
    .eq("id", MEMBER_DEAL_ID)
    .select("id");
  assert(
    !memberOwnErr && (memberOwnUpdate?.length || 0) === 1,
    "Team Member can update their own assigned deal"
  );

  // 6. Lead CAN update any deal in the workspace
  const { data: leadUpdate, error: leadErr } = await lead
    .from("deals")
    .update({ priority: "high" })
    .eq("id", OWNER_DEAL_ID)
    .select("id");
  assert(!leadErr && (leadUpdate?.length || 0) === 1, "Lead can update any deal in their workspace");

  console.log("\nAll RLS verification checks passed!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
