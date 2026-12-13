"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Archive,
  BarChart3,
  Bell,
  Building2,
  CheckSquare,
  ChevronDown,
  Contact,
  CreditCard,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useWorkspace } from "@/components/layout/workspace-provider";
import { signOutAction } from "@/actions/auth";
import { cn, getInitials } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { workspace, role, profile, userEmail, allWorkspaces } = useWorkspace();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const base = `/workspaces/${workspace.id}`;

  const primaryNav: NavItem[] = [
    { label: "Overview", href: `${base}/overview`, icon: LayoutDashboard },
    { label: "Sponsorship Pipeline", href: `${base}/pipeline`, icon: Kanban },
    { label: "Companies", href: `${base}/companies`, icon: Building2 },
    { label: "Contacts", href: `${base}/contacts`, icon: Contact },
    { label: "Follow-ups", href: `${base}/follow-ups`, icon: Bell },
  ];

  const opsNav: NavItem[] = [
    { label: "Packages", href: `${base}/packages`, icon: Package },
    { label: "Deliverables", href: `${base}/deliverables`, icon: CheckSquare },
    { label: "Payments", href: `${base}/payments`, icon: CreditCard },
    { label: "Reports & Analytics", href: `${base}/reports`, icon: BarChart3 },
  ];

  const adminNav: NavItem[] = [
    { label: "Team", href: `${base}/team`, icon: Users },
    { label: "Past Editions", href: `${base}/archives`, icon: Archive },
    { label: "Settings", href: `${base}/settings`, icon: Settings },
  ];

  const renderNavSection = (title: string, items: NavItem[]) => (
    <div className="space-y-0.5">
      <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400/80">
        {title}
      </p>
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-blue-600/20 text-white"
                : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
            )}
          >
            <item.icon className={cn("h-4 w-4 shrink-0", active ? "text-blue-400" : "text-slate-400")} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0F172A] text-slate-200">
      {/* Brand + Workspace Switcher */}
      <div className="border-b border-slate-800 p-3">
        <div className="mb-2.5 flex items-center justify-between px-1">
          <Link href="/workspaces" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white">
              SD
            </div>
            <span className="text-sm font-semibold tracking-tight text-white">SponsorDesk</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center justify-between rounded-md border border-slate-700/80 bg-slate-800/70 px-2.5 py-2 text-left transition-colors hover:bg-slate-800"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{workspace.name}</p>
                <p className="truncate text-[11px] text-slate-400">
                  Edition {workspace.edition} · {workspace.currency}
                </p>
              </div>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-60" align="start">
            <DropdownMenuLabel>Switch Event Edition</DropdownMenuLabel>
            {allWorkspaces.map((ws) => (
              <DropdownMenuItem
                key={ws.id}
                onSelect={() => {
                  setMobileOpen(false);
                  router.push(`/workspaces/${ws.id}/overview`);
                }}
                className="flex items-center justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-slate-900">{ws.name}</p>
                  <p className="text-[11px] text-slate-500">Edition {ws.edition}</p>
                </div>
                {ws.id === workspace.id && (
                  <span className="h-2 w-2 rounded-full bg-blue-600" />
                )}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => router.push("/workspaces")}>
              All Workspaces / Create New
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2">
        {renderNavSection("Campaign", primaryNav)}
        {renderNavSection("Operations", opsNav)}
        {renderNavSection("Workspace", adminNav)}
      </nav>

      {/* Current User Footer */}
      <div className="border-t border-slate-800 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-white">
              {getInitials(profile?.full_name || userEmail)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-white">
                {profile?.full_name || userEmail}
              </p>
              <p className="truncate text-[11px] text-slate-400">{ROLE_LABELS[role]}</p>
            </div>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              title="Sign out"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Persistent Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-slate-800 lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex w-64 max-w-[85vw] flex-col">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        {workspace.is_demo && (
          <div className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-1.5 text-xs font-medium text-amber-900 border-b border-amber-200">
            <Badge variant="warning" className="bg-amber-200/80 text-amber-950 border-amber-300">
              DEMO DATA
            </Badge>
            <span>
              You are viewing a sample demo workspace ({workspace.name}). Production accounts never
              mix demo records.
            </span>
          </div>
        )}

        {/* Mobile Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-semibold text-slate-900">{workspace.name}</span>
          </div>
          <Badge variant="secondary" className="text-[11px]">
            {ROLE_LABELS[role]}
          </Badge>
        </header>

        {/* Read-Only Banner for Faculty / Viewers */}
        {role === "viewer" && (
          <div className="border-b border-slate-200 bg-slate-100 px-4 py-1.5 text-center text-xs text-slate-600">
            Read-only access ({ROLE_LABELS[role]}). Editing, creating, and deleting records are
            disabled.
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
