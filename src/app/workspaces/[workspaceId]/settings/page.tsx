import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import { SettingsClient } from "@/components/features/settings/settings-client";

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  await requireWorkspaceAccess(workspaceId);
  return <SettingsClient />;
}
