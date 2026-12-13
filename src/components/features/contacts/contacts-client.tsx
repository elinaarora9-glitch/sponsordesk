"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Contact as ContactIcon, Download, ExternalLink, Mail, Phone, Search } from "lucide-react";
import { useWorkspace } from "@/components/layout/workspace-provider";
import { canCreateRecords } from "@/lib/auth/permissions";
import { formatDate } from "@/lib/utils";
import type { Company, Contact } from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { VerificationBadge } from "@/components/shared/status-badge";
import { ContactFormDialog } from "@/components/features/contacts/contact-form-dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function ContactsClient({
  contacts,
  companies,
}: {
  contacts: Contact[];
  companies: Pick<Company, "id" | "name">[];
}) {
  const { workspace, role } = useWorkspace();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (statusFilter !== "all" && c.verification_status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.designation || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        (c.company?.name || "").toLowerCase().includes(q)
      );
    });
  }, [contacts, search, statusFilter]);

  const canWrite = canCreateRecords(role);

  return (
    <div>
      <PageHeader
        title="Contacts"
        description="Sponsor decision-makers and brand partnership leads across your company directory."
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspace.id}/overview` },
          { label: "Contacts" },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/workspaces/${workspace.id}/export/contacts`} download>
                <Download className="h-4 w-4" />
                Export CSV
              </a>
            </Button>
            {canWrite && companies.length > 0 && (
              <ContactFormDialog workspaceId={workspace.id} companies={companies} />
            )}
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by contact name, company, role, or email..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-white px-3 text-sm shadow-sm"
        >
          <option value="all">All Verification Statuses</option>
          <option value="verified">Verified</option>
          <option value="unverified">Unverified</option>
          <option value="bounced">Bounced</option>
          <option value="outdated">Outdated</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ContactIcon}
          title={contacts.length === 0 ? "No contacts yet" : "No matching contacts"}
          description={
            companies.length === 0
              ? "Add a company first before adding sponsor contacts."
              : "Add decision-makers to track direct outreach, email verification, and last contacted dates."
          }
          action={
            canWrite && companies.length > 0 ? (
              <ContactFormDialog workspaceId={workspace.id} companies={companies} />
            ) : undefined
          }
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contact</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Direct Channels</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Contacted</TableHead>
                <TableHead>Source</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((contact) => (
                <TableRow key={contact.id}>
                  <TableCell>
                    <p className="font-medium text-slate-900">{contact.name}</p>
                    <p className="text-xs text-slate-500">
                      {[contact.designation, contact.department].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </TableCell>
                  <TableCell>
                    {contact.company ? (
                      <Link
                        href={`/workspaces/${workspace.id}/companies/${contact.company.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {contact.company.name}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1 text-xs">
                      {contact.email && (
                        <a
                          href={`mailto:${contact.email}`}
                          className="flex items-center gap-1.5 text-slate-700 hover:text-blue-600"
                        >
                          <Mail className="h-3.5 w-3.5 text-slate-400" />
                          {contact.email}
                        </a>
                      )}
                      {contact.phone && (
                        <span className="flex items-center gap-1.5 text-slate-600">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {contact.phone}
                        </span>
                      )}
                      {contact.linkedin_url && (
                        <a
                          href={contact.linkedin_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                        >
                          LinkedIn <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <VerificationBadge status={contact.verification_status} />
                  </TableCell>
                  <TableCell className="text-xs text-slate-600 tabular-nums">
                    {formatDate(contact.last_contacted_at)}
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">{contact.source || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
