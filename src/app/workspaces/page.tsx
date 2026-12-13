import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Calendar, FolderKanban, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "@/actions/auth";
import { formatCurrency, formatDate } from "@/lib/utils";
import { RoleBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { CreateWorkspaceDialog } from "@/components/features/workspaces/create-workspace-dialog";
import type { MemberRole, Workspace } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function WorkspacesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: memberships } = await supabase
    .from("members")
    .select("role, workspace:workspaces(*)")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: false });

  const workspaces: (Workspace & { role: MemberRole })[] = (memberships || [])
    .map((m: Record<string, unknown>) => {
      const ws = m.workspace as Workspace | null;
      if (!ws) return null;
      return { ...ws, role: m.role as MemberRole };
    })
    .filter((item): item is Workspace & { role: MemberRole } => item !== null);

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F172A] text-white font-semibold text-sm">
              SD
            </div>
            <span className="text-base font-semibold tracking-tight text-slate-900">
              SponsorDesk
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline">{user.email}</span>
            <form action={signOutAction}>
              <Button variant="outline" size="sm" type="submit">
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Event Workspaces
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Select an event edition to manage its sponsorship campaign, or start a new workspace.
            </p>
          </div>
          <CreateWorkspaceDialog />
        </div>

        {params.error === "access_denied" && (
          <div className="mb-6 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            You do not have permission to access that workspace.
          </div>
        )}

        {workspaces.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="No event workspaces yet"
            description="Create your first event workspace to centralize sponsors, pipeline deals, packages, and deliverables."
            action={<CreateWorkspaceDialog triggerLabel="Create your first workspace" />}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workspaces.map((ws) => (
              <Link key={ws.id} href={`/workspaces/${ws.id}/overview`} className="group block">
                <Card className="h-full transition-all hover:border-blue-300 hover:shadow-md">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <CardTitle className="truncate text-base group-hover:text-blue-600 transition-colors">
                          {ws.name}
                        </CardTitle>
                        <CardDescription className="mt-0.5">
                          {ws.event_name} · Edition {ws.edition}
                        </CardDescription>
                      </div>
                      <RoleBadge role={ws.role} />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {ws.is_demo && <Badge variant="warning">Demo Workspace</Badge>}
                      {ws.is_archived && <Badge variant="secondary">Archived</Badge>}
                    </div>
                    <div className="space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Target</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(ws.sponsorship_target_amount, ws.currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Calendar className="h-3.5 w-3.5" /> Event Date
                        </span>
                        <span className="tabular-nums">{formatDate(ws.event_date)}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-end pt-1 text-xs font-medium text-blue-600">
                      Open workspace
                      <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
