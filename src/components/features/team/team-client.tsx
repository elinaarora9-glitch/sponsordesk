"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Loader2, Shield, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/layout/workspace-provider";
import { canChangeRoles, canManageTeam, ROLE_LABELS } from "@/lib/auth/permissions";
import {
  inviteMemberAction,
  removeMemberAction,
  revokeInvitationAction,
  updateMemberRoleAction,
} from "@/actions/team";
import { formatDate, getInitials } from "@/lib/utils";
import type { Member, MemberRole, WorkspaceInvitation } from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { RoleBadge } from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function TeamClient({
  members,
  invitations,
}: {
  members: Member[];
  invitations: WorkspaceInvitation[];
}) {
  const { workspace, role, member: currentMember } = useWorkspace();
  const router = useRouter();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberRole>("member");
  const [inviting, setInviting] = useState(false);
  const [createdInviteUrl, setCreatedInviteUrl] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Member | null>(null);
  const [removing, setRemoving] = useState(false);

  const allowInvite = canManageTeam(role);
  const allowRoleEdit = canChangeRoles(role);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    setCreatedInviteUrl(null);
    const res = await inviteMemberAction(workspace.id, {
      email: inviteEmail,
      role: inviteRole,
    });
    setInviting(false);
    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to create invitation");
      return;
    }
    setCreatedInviteUrl(res.data.inviteUrl);
    setInviteEmail("");
    toast.success("Invitation created — copy the invite link below");
    router.refresh();
  };

  const handleRoleChange = async (memberId: string, nextRole: MemberRole) => {
    const res = await updateMemberRoleAction(workspace.id, memberId, nextRole);
    if (!res.success) {
      toast.error(res.error || "Could not update role");
      return;
    }
    toast.success("Role updated");
    router.refresh();
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    const res = await removeMemberAction(workspace.id, removeTarget.id);
    setRemoving(false);
    if (!res.success) {
      toast.error(res.error || "Could not remove member");
      return;
    }
    toast.success("Member removed from workspace");
    setRemoveTarget(null);
    router.refresh();
  };

  const handleRevokeInvite = async (id: string) => {
    const res = await revokeInvitationAction(workspace.id, id);
    if (!res.success) {
      toast.error(res.error || "Failed to revoke invitation");
      return;
    }
    toast.success("Invitation revoked");
    router.refresh();
  };

  const copyLink = async (token: string) => {
    const url = `${window.location.origin}/invite/${token}`;
    await navigator.clipboard.writeText(url);
    toast.success("Invitation link copied to clipboard");
  };

  return (
    <div>
      <PageHeader
        title="Team & Permissions"
        description="Manage workspace members, faculty observers, and role-based database access."
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspace.id}/overview` },
          { label: "Team" },
        ]}
        actions={
          allowInvite ? (
            <Dialog
              open={inviteOpen}
              onOpenChange={(v) => {
                setInviteOpen(v);
                if (!v) setCreatedInviteUrl(null);
              }}
            >
              <DialogTrigger asChild>
                <Button variant="navy" size="sm">
                  <UserPlus className="h-4 w-4" />
                  Invite Member
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Invite Team Member</DialogTitle>
                  <DialogDescription>
                    Generate a role-scoped invitation link for {workspace.name}.
                  </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleInvite} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="inv-email">Email Address *</Label>
                    <Input
                      id="inv-email"
                      type="email"
                      required
                      placeholder="teammate@university.edu"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inv-role">Workspace Role</Label>
                    <select
                      id="inv-role"
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as MemberRole)}
                      className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm"
                    >
                      {role === "owner" && <option value="owner">Workspace Owner (Full Control)</option>}
                      {role === "owner" && <option value="lead">Sponsorship Lead (Manage All Records)</option>}
                      <option value="member">Team Member (Assigned Deals & Outreach)</option>
                      <option value="viewer">Viewer / Faculty Coordinator (Read-Only)</option>
                    </select>
                  </div>

                  {createdInviteUrl && (
                    <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs space-y-2">
                      <p className="font-semibold text-emerald-900">
                        Share this invitation link with the invitee:
                      </p>
                      <div className="flex items-center gap-2">
                        <Input readOnly value={createdInviteUrl} className="h-8 bg-white text-xs" />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={async () => {
                            await navigator.clipboard.writeText(createdInviteUrl);
                            toast.success("Copied invite link");
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}

                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                      Close
                    </Button>
                    <Button type="submit" variant="navy" disabled={inviting}>
                      {inviting && <Loader2 className="h-4 w-4 animate-spin" />}
                      Create Invitation
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          ) : undefined
        }
      />

      <div className="space-y-6">
        {/* Role Guide */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              role: "owner" as MemberRole,
              desc: "Full workspace control, settings, roles, financial reports, and edition cloning.",
            },
            {
              role: "lead" as MemberRole,
              desc: "Manage all companies, deals, packages, deliverables, and invite members/viewers.",
            },
            {
              role: "member" as MemberRole,
              desc: "Add companies/contacts, log outreach, and update assigned deals & deliverables.",
            },
            {
              role: "viewer" as MemberRole,
              desc: "Read-only faculty/coordinator visibility into dashboards, pipeline, and reports.",
            },
          ].map((item) => (
            <Card key={item.role} className="p-4">
              <div className="flex items-center gap-2">
                <Shield className="h-3.5 w-3.5 text-slate-500" />
                <span className="text-xs font-semibold text-slate-900">{ROLE_LABELS[item.role]}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{item.desc}</p>
            </Card>
          ))}
        </div>

        {/* Active Members Table */}
        <Card>
          <CardHeader>
            <CardTitle>Active Members ({members.length})</CardTitle>
            <CardDescription>Permissions are enforced at both UI and PostgreSQL RLS layers.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                  {allowRoleEdit && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
                          {getInitials(m.profile?.full_name || m.profile?.email)}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">
                            {m.profile?.full_name || "Team Member"}
                            {m.id === currentMember.id && (
                              <span className="ml-1.5 text-xs text-slate-400">(You)</span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500">{m.profile?.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {allowRoleEdit ? (
                        <select
                          value={m.role}
                          onChange={(e) => handleRoleChange(m.id, e.target.value as MemberRole)}
                          className="h-8 rounded-md border border-input bg-white px-2.5 text-xs"
                        >
                          <option value="owner">Workspace Owner</option>
                          <option value="lead">Sponsorship Lead</option>
                          <option value="member">Team Member</option>
                          <option value="viewer">Viewer / Faculty</option>
                        </select>
                      ) : (
                        <RoleBadge role={m.role} />
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600 tabular-nums">
                      {formatDate(m.joined_at)}
                    </TableCell>
                    {allowRoleEdit && (
                      <TableCell className="text-right">
                        {m.id !== currentMember.id && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setRemoveTarget(m)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Pending Invitations */}
        {invitations.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Pending Invitations ({invitations.length})</CardTitle>
              <CardDescription>Copy and share invite links with pending team members.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invited Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invitations.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-medium text-slate-900">{inv.email}</TableCell>
                      <TableCell>
                        <RoleBadge role={inv.role} />
                      </TableCell>
                      <TableCell className="text-xs text-slate-600 tabular-nums">
                        {formatDate(inv.expires_at)}
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="outline" size="sm" onClick={() => copyLink(inv.token)}>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Link
                        </Button>
                        {allowInvite && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-600 hover:bg-rose-50"
                            onClick={() => handleRevokeInvite(inv.id)}
                          >
                            Revoke
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(v) => !v && setRemoveTarget(null)}
        title={`Remove ${removeTarget?.profile?.full_name || "member"}?`}
        description="They will immediately lose access to this workspace. Existing deal history remains intact."
        confirmLabel="Remove Member"
        onConfirm={handleRemoveMember}
        loading={removing}
      />
    </div>
  );
}
