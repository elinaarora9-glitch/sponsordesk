import type { MemberRole } from "@/types/database";

export function isReadOnly(role: MemberRole): boolean {
  return role === "viewer";
}

export function canManageWorkspace(role: MemberRole): boolean {
  return role === "owner";
}

export function canManageTeam(role: MemberRole): boolean {
  return role === "owner" || role === "lead";
}

export function canInviteRole(actorRole: MemberRole, targetRole: MemberRole): boolean {
  if (actorRole === "owner") return true;
  if (actorRole === "lead") return targetRole === "member" || targetRole === "viewer";
  return false;
}

export function canChangeRoles(role: MemberRole): boolean {
  return role === "owner";
}

export function canManagePackages(role: MemberRole): boolean {
  return role === "owner" || role === "lead";
}

export function canRecordPayments(role: MemberRole): boolean {
  return role === "owner" || role === "lead";
}

export function canCreateRecords(role: MemberRole): boolean {
  return role === "owner" || role === "lead" || role === "member";
}

export function canDeleteRecords(role: MemberRole): boolean {
  return role === "owner" || role === "lead";
}

export function canEditDeal(
  role: MemberRole,
  currentMemberId: string | null,
  dealOwnerMemberId: string | null
): boolean {
  if (role === "owner" || role === "lead") return true;
  if (role === "member") {
    return Boolean(currentMemberId && dealOwnerMemberId && currentMemberId === dealOwnerMemberId);
  }
  return false;
}

export function canEditDeliverable(
  role: MemberRole,
  currentMemberId: string | null,
  deliverableOwnerId: string | null,
  dealOwnerMemberId: string | null
): boolean {
  if (role === "owner" || role === "lead") return true;
  if (role === "member" && currentMemberId) {
    return deliverableOwnerId === currentMemberId || dealOwnerMemberId === currentMemberId;
  }
  return false;
}

export const ROLE_LABELS: Record<MemberRole, string> = {
  owner: "Workspace Owner",
  lead: "Sponsorship Lead",
  member: "Team Member",
  viewer: "Viewer / Faculty",
};
