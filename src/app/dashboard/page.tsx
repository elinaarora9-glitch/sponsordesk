import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardRedirectPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: memberships } = await supabase
    .from("members")
    .select("workspace_id, workspace:workspaces(is_archived)")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: false });

  const active = (memberships || []).find(
    (m: Record<string, unknown>) => !(m.workspace as { is_archived?: boolean } | null)?.is_archived
  );
  const firstWorkspaceId = (active?.workspace_id || memberships?.[0]?.workspace_id) as
    | string
    | undefined;

  if (firstWorkspaceId) {
    redirect(`/workspaces/${firstWorkspaceId}/overview`);
  }

  redirect("/workspaces");
}
