"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  ExternalLink,
  Globe,
  History,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/layout/workspace-provider";
import { canCreateRecords, canDeleteRecords } from "@/lib/auth/permissions";
import { deleteCompanyAction } from "@/actions/companies";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import type { Activity, Company, Contact, Deal, Workspace } from "@/types/database";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  PaymentStatusBadge,
  StageBadge,
  VerificationBadge,
} from "@/components/shared/status-badge";
import { CompanyFormDialog } from "@/components/features/companies/company-form-dialog";
import { ContactFormDialog } from "@/components/features/contacts/contact-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface HistoricalDealItem extends Deal {
  workspace?: Pick<Workspace, "id" | "name" | "edition" | "currency">;
}

export function CompanyProfileClient({
  company,
  contacts,
  currentDeals,
  pastDeals,
  activities,
}: {
  company: Company;
  contacts: Contact[];
  currentDeals: Deal[];
  pastDeals: HistoricalDealItem[];
  activities: Activity[];
}) {
  const { workspace, role } = useWorkspace();
  const router = useRouter();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const canWrite = canCreateRecords(role);
  const canDelete = canDeleteRecords(role);
  const previouslySponsored = pastDeals.some((d) => d.sales_stage === "won");

  const handleDelete = async () => {
    setDeleting(true);
    const res = await deleteCompanyAction(workspace.id, company.id);
    setDeleting(false);
    if (!res.success) {
      toast.error(res.error || "Could not delete company");
      setConfirmDeleteOpen(false);
      return;
    }
    toast.success("Company deleted");
    router.push(`/workspaces/${workspace.id}/companies`);
  };

  return (
    <div>
      <PageHeader
        title={company.name}
        description={
          [company.industry, company.city, company.country].filter(Boolean).join(" · ") ||
          "Sponsor & prospect profile"
        }
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspace.id}/overview` },
          { label: "Companies", href: `/workspaces/${workspace.id}/companies` },
          { label: company.name },
        ]}
        actions={
          <>
            {previouslySponsored && (
              <Badge variant="success" className="gap-1 py-1">
                <Sparkles className="h-3 w-3" />
                Previously Sponsored
              </Badge>
            )}
            {canWrite && (
              <CompanyFormDialog
                workspaceId={workspace.id}
                company={company}
                trigger={
                  <Button variant="outline" size="sm">
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                }
              />
            )}
            {canDelete && (
              <Button
                variant="outline"
                size="sm"
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column: Overview + Contacts */}
        <div className="space-y-6 lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-slate-500" />
                Company Overview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Industry</span>
                <span className="font-medium text-slate-900">{company.industry || "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <MapPin className="h-3.5 w-3.5" /> Location
                </span>
                <span className="text-slate-800">
                  {[company.city, company.country].filter(Boolean).join(", ") || "—"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Globe className="h-3.5 w-3.5" /> Website
                </span>
                {company.website ? (
                  <a
                    href={
                      company.website.startsWith("http")
                        ? company.website
                        : `https://${company.website}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                  >
                    {company.domain || company.website}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span>—</span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Size</span>
                <span className="text-slate-800">{company.company_size || "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Source</span>
                <span className="text-slate-800">{company.source || "—"}</span>
              </div>

              {company.tags.length > 0 && (
                <div className="pt-2">
                  <p className="mb-1.5 text-xs font-medium text-slate-500">Tags</p>
                  <div className="flex flex-wrap gap-1.5">
                    {company.tags.map((t) => (
                      <Badge key={t} variant="secondary">
                        {t}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {company.notes && (
                <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-700">
                  <p className="mb-1 font-semibold text-slate-800">Notes & Preferences</p>
                  <p className="whitespace-pre-wrap leading-relaxed">{company.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Contacts ({contacts.length})</CardTitle>
                <CardDescription>Decision-makers & points of contact</CardDescription>
              </div>
              {canWrite && (
                <ContactFormDialog
                  workspaceId={workspace.id}
                  companies={[{ id: company.id, name: company.name }]}
                  defaultCompanyId={company.id}
                />
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {contacts.length === 0 ? (
                <p className="text-xs text-slate-500">No contacts linked to this company yet.</p>
              ) : (
                contacts.map((ct) => (
                  <div
                    key={ct.id}
                    className="rounded-md border border-slate-200 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{ct.name}</p>
                        <p className="text-slate-500">
                          {[ct.designation, ct.department].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <VerificationBadge status={ct.verification_status} />
                    </div>
                    {ct.email && (
                      <a
                        href={`mailto:${ct.email}`}
                        className="flex items-center gap-1.5 text-slate-700 hover:text-blue-600"
                      >
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        {ct.email}
                      </a>
                    )}
                    {ct.phone && (
                      <p className="flex items-center gap-1.5 text-slate-600">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {ct.phone}
                      </p>
                    )}
                    {ct.linkedin_url && (
                      <a
                        href={ct.linkedin_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                      >
                        LinkedIn Profile <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Current Deals, Past Editions History, Activity Timeline */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Current Event Deals ({workspace.edition})</CardTitle>
                <CardDescription>Active sponsorship opportunities in this workspace</CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/workspaces/${workspace.id}/pipeline`}>View Pipeline</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {currentDeals.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No sponsorship deal created for {company.name} in {workspace.name} yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {currentDeals.map((deal) => (
                    <Link
                      key={deal.id}
                      href={`/workspaces/${workspace.id}/deals/${deal.id}`}
                      className="flex flex-col gap-2 rounded-md border border-slate-200 p-3.5 transition-colors hover:border-blue-300 hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StageBadge stage={deal.sales_stage} />
                          <PaymentStatusBadge status={deal.payment_status} />
                          {deal.package?.name && (
                            <Badge variant="outline">{deal.package.name}</Badge>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          Next follow-up: {formatDate(deal.next_followup_date)}
                          {deal.next_action ? ` — ${deal.next_action}` : ""}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-sm font-semibold text-slate-900">
                          {formatCurrency(
                            deal.amount_confirmed || deal.amount_negotiated || deal.amount_quoted,
                            workspace.currency
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {deal.amount_confirmed > 0
                            ? "Confirmed"
                            : deal.amount_negotiated > 0
                            ? "Negotiated"
                            : "Quoted"}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-4 w-4 text-slate-500" />
                Previous Sponsorship History
              </CardTitle>
              <CardDescription>
                Institutional memory preserved from earlier editions of {workspace.event_name}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pastDeals.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No sponsorship records from previous event editions.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {pastDeals.map((deal) => (
                    <div
                      key={deal.id}
                      className="flex flex-col gap-2 rounded-md border border-slate-200 bg-slate-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {deal.workspace?.name || `Edition ${deal.workspace?.edition || "Past"}`}
                          </span>
                          <StageBadge stage={deal.sales_stage} />
                        </div>
                        {deal.notes && (
                          <p className="mt-1 text-xs text-slate-600">{deal.notes}</p>
                        )}
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-sm font-semibold text-slate-900">
                          {formatCurrency(
                            deal.amount_confirmed || deal.amount_quoted,
                            deal.workspace?.currency || workspace.currency
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500">Historical commitment</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity History ({activities.length})</CardTitle>
              <CardDescription>Calls, emails, meetings, and stage changes</CardDescription>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <p className="text-sm text-slate-500">No activities logged for this company yet.</p>
              ) : (
                <div className="space-y-3">
                  {activities.map((act) => (
                    <div
                      key={act.id}
                      className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-[11px] capitalize">
                            {act.activity_type.replace("_", " ")}
                          </Badge>
                          <span className="text-xs text-slate-500">
                            {formatDateTime(act.activity_date)}
                          </span>
                        </div>
                        <p className="text-sm text-slate-800">{act.summary}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title={`Delete ${company.name}?`}
        description="This permanently removes the company and its contacts. Companies linked to existing deals cannot be deleted."
        confirmLabel="Delete Company"
        onConfirm={handleDelete}
        loading={deleting}
      />
    </div>
  );
}
