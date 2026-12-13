import { requireWorkspaceAccess } from "@/lib/supabase/workspace-guard";
import { WorkspaceProvider } from "@/components/layout/workspace-provider";
import { AppShell } from "@/components/layout/app-sidebar";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const session = await requireWorkspaceAccess(workspaceId);

  return (
    <WorkspaceProvider value={session}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
