"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Download, ExternalLink, Search, Sparkles } from "lucide-react";
import { useWorkspace } from "@/components/layout/workspace-provider";
import { canCreateRecords } from "@/lib/auth/permissions";
import type { Company } from "@/types/database";
import type { DuplicateCandidate } from "@/lib/domain/normalization";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { CompanyFormDialog } from "@/components/features/companies/company-form-dialog";
import { CsvImportWizard } from "@/components/features/companies/csv-import-wizard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface EnrichedCompany extends Company {
  contactsCount: number;
  activeDealsCount: number;
  previouslySponsored: boolean;
  contactEmails: string[];
}

export function CompaniesClient({ companies }: { companies: EnrichedCompany[] }) {
  const { workspace, role } = useWorkspace();
  const [search, setSearch] = useState("");
  const [industryFilter, setIndustryFilter] = useState("all");
  const [returningOnly, setReturningOnly] = useState(false);

  const industries = useMemo(() => {
    const set = new Set<string>();
    companies.forEach((c) => {
      if (c.industry) set.add(c.industry);
    });
    return Array.from(set).sort();
  }, [companies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies.filter((c) => {
      if (industryFilter !== "all" && c.industry !== industryFilter) return false;
      if (returningOnly && !c.previouslySponsored) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.industry || "").toLowerCase().includes(q) ||
        (c.city || "").toLowerCase().includes(q) ||
        (c.domain || "").toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [companies, search, industryFilter, returningOnly]);

  const duplicateCandidates: DuplicateCandidate[] = useMemo(
    () =>
      companies.map((c) => ({
        id: c.id,
        name: c.name,
        normalized_name: c.normalized_name,
        domain: c.domain,
        contactEmails: c.contactEmails,
      })),
    [companies]
  );

  const canWrite = canCreateRecords(role);

  return (
    <div>
      <PageHeader
        title="Companies"
        description="Central sponsor & prospect directory shared cleanly across event editions."
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspace.id}/overview` },
          { label: "Companies" },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/workspaces/${workspace.id}/export/companies`} download>
                <Download className="h-4 w-4" />
                Export CSV
              </a>
            </Button>
            {canWrite && (
              <>
                <CsvImportWizard
                  workspaceId={workspace.id}
                  existingCompanies={duplicateCandidates}
                />
                <CompanyFormDialog workspaceId={workspace.id} />
              </>
            )}
          </>
        }
      />

      {/* Search & Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by company name, domain, city, or tag..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          value={industryFilter}
          onChange={(e) => setIndustryFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-white px-3 text-sm shadow-sm"
        >
          <option value="all">All Industries</option>
          {industries.map((ind) => (
            <option key={ind} value={ind}>
              {ind}
            </option>
          ))}
        </select>
        <Button
          variant={returningOnly ? "default" : "outline"}
          size="sm"
          onClick={() => setReturningOnly((v) => !v)}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Previously Sponsored
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={companies.length === 0 ? "No companies added yet" : "No matching companies"}
          description={
            companies.length === 0
              ? "Add your first prospect company or import an existing sponsorship spreadsheet via CSV."
              : "Try adjusting your search query or industry filter."
          }
          action={
            companies.length === 0 && canWrite ? (
              <CompanyFormDialog workspaceId={workspace.id} />
            ) : undefined
          }
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Company</TableHead>
                <TableHead>Industry</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Contacts</TableHead>
                <TableHead>Active Deals</TableHead>
                <TableHead>Tags</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((company) => (
                <TableRow key={company.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/workspaces/${workspace.id}/companies/${company.id}`}
                          className="font-medium text-slate-900 hover:text-blue-600 transition-colors"
                        >
                          {company.name}
                        </Link>
                        {company.previouslySponsored && (
                          <Badge variant="success" className="text-[11px]">
                            Previously Sponsored
                          </Badge>
                        )}
                      </div>
                      {company.domain && (
                        <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                          {company.domain}
                          {company.website && <ExternalLink className="h-3 w-3" />}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-slate-600">{company.industry || "—"}</TableCell>
                  <TableCell className="text-slate-600">
                    {[company.city, company.country].filter(Boolean).join(", ") || "—"}
                  </TableCell>
                  <TableCell className="tabular-nums font-medium">
                    {company.contactsCount}
                  </TableCell>
                  <TableCell className="tabular-nums font-medium">
                    {company.activeDealsCount}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {company.tags.slice(0, 3).map((tag) => (
                        <Badge key={tag} variant="secondary" className="text-[11px]">
                          {tag}
                        </Badge>
                      ))}
                      {company.tags.length > 3 && (
                        <Badge variant="outline" className="text-[11px]">
                          +{company.tags.length - 3}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
