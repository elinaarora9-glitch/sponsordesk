"use client";

import { createContext, useContext } from "react";
import type { Member, MemberRole, Profile, Workspace } from "@/types/database";

export interface WorkspaceContextValue {
  userId: string;
  userEmail: string;
  profile: Profile | null;
  workspace: Workspace;
  member: Member;
  role: MemberRole;
  allWorkspaces: (Workspace & { role: MemberRole })[];
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  value,
  children,
}: {
  value: WorkspaceContextValue;
  children: React.ReactNode;
}) {
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return ctx;
}
