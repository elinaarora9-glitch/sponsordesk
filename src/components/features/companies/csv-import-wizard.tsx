"use client";

import { useMemo, useState } from "react";
import Papa from "papaparse";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  detectDuplicateCompany,
  type DuplicateCandidate,
  type DuplicateMatch,
} from "@/lib/domain/normalization";
import {
  importCompaniesCsvAction,
  type CsvImportRowPayload,
  type CsvImportSummary,
} from "@/actions/companies";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

const TARGET_FIELDS = [
  { key: "companyName", label: "Company Name *", required: true },
  { key: "industry", label: "Industry", required: false },
  { key: "website", label: "Website / Domain", required: false },
  { key: "city", label: "City", required: false },
  { key: "country", label: "Country", required: false },
  { key: "source", label: "Source", required: false },
  { key: "notes", label: "Notes", required: false },
  { key: "contactName", label: "Contact Name", required: false },
  { key: "contactDesignation", label: "Contact Designation", required: false },
  { key: "contactEmail", label: "Contact Email", required: false },
  { key: "contactPhone", label: "Contact Phone", required: false },
  { key: "contactLinkedin", label: "Contact LinkedIn URL", required: false },
] as const;

type TargetFieldKey = (typeof TARGET_FIELDS)[number]["key"];

function autoMapHeader(headers: string[]): Record<TargetFieldKey, string> {
  const mapping: Record<string, string> = {};
  const matchers: Record<TargetFieldKey, RegExp> = {
    companyName: /^(company|company.?name|organization|sponsor|brand|name)$/i,
    industry: /^(industry|sector|vertical|category)$/i,
    website: /^(website|url|domain|site)$/i,
    city: /^(city|location|hq)$/i,
    country: /^(country)$/i,
    source: /^(source|lead.?source)$/i,
    notes: /^(notes|remarks|comments)$/i,
    contactName: /^(contact|contact.?name|poc|person|full.?name)$/i,
    contactDesignation: /^(designation|title|role|position)$/i,
    contactEmail: /^(email|contact.?email|mail)$/i,
    contactPhone: /^(phone|mobile|contact.?phone|whatsapp)$/i,
    contactLinkedin: /^(linkedin|linkedin.?url)$/i,
  };

  for (const field of TARGET_FIELDS) {
    const found = headers.find((h) => matchers[field.key].test(h.trim()));
    mapping[field.key] = found || "";
  }
  return mapping as Record<TargetFieldKey, string>;
}

interface AnalyzedRow {
  index: number;
  payload: CsvImportRowPayload;
  validationError: string | null;
  duplicate: DuplicateMatch | null;
}

export function CsvImportWizard({
  workspaceId,
  existingCompanies,
}: {
  workspaceId: string;
  existingCompanies: DuplicateCandidate[];
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [columnMap, setColumnMap] = useState<Record<TargetFieldKey, string>>({
    companyName: "",
    industry: "",
    website: "",
    city: "",
    country: "",
    source: "",
    notes: "",
    contactName: "",
    contactDesignation: "",
    contactEmail: "",
    contactPhone: "",
    contactLinkedin: "",
  });
  const [dupResolutions, setDupResolutions] = useState<Record<number, "skip" | "reuse_company">>({});
  const [submitting, setSubmitting] = useState(false);
  const [summary, setSummary] = useState<CsvImportSummary | null>(null);

  const resetWizard = () => {
    setStep(1);
    setFileName("");
    setHeaders([]);
    setRawRows([]);
    setDupResolutions({});
    setSummary(null);
  };

  const handleFileUpload = (file: File | null) => {
    if (!file) return;
    setFileName(file.name);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsedHeaders = results.meta.fields || [];
        if (parsedHeaders.length === 0 || results.data.length === 0) {
          toast.error("CSV file appears empty or missing column headers");
          return;
        }
        setHeaders(parsedHeaders);
        setRawRows(results.data.slice(0, 500));
        setColumnMap(autoMapHeader(parsedHeaders));
        setStep(2);
      },
      error: (err) => {
        toast.error(`Failed to parse CSV: ${err.message}`);
      },
    });
  };

  const analyzedRows: AnalyzedRow[] = useMemo(() => {
    return rawRows.map((raw, index) => {
      const getVal = (key: TargetFieldKey) => {
        const col = columnMap[key];
        return col ? (raw[col] || "").trim() : "";
      };

      const companyName = getVal("companyName");
      const contactEmail = getVal("contactEmail");
      const website = getVal("website");

      let validationError: string | null = null;
      if (!companyName) {
        validationError = "Missing required company name";
      } else if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
        validationError = `Invalid email: ${contactEmail}`;
      }

      const duplicate = companyName
        ? detectDuplicateCompany({ name: companyName, website, contactEmail }, existingCompanies)
        : null;

      return {
        index,
        validationError,
        duplicate,
        payload: {
          companyName,
          industry: getVal("industry"),
          website,
          city: getVal("city"),
          country: getVal("country"),
          source: getVal("source"),
          notes: getVal("notes"),
          contactName: getVal("contactName"),
          contactDesignation: getVal("contactDesignation"),
          contactEmail,
          contactPhone: getVal("contactPhone"),
          contactLinkedin: getVal("contactLinkedin"),
        },
      };
    });
  }, [rawRows, columnMap, existingCompanies]);

  const invalidRows = analyzedRows.filter((r) => r.validationError);
  const duplicateRows = analyzedRows.filter((r) => !r.validationError && r.duplicate);
  const cleanRows = analyzedRows.filter((r) => !r.validationError && !r.duplicate);

  const handleConfirmImport = async () => {
    setSubmitting(true);
    try {
      const finalPayload: CsvImportRowPayload[] = analyzedRows
        .filter((r) => !r.validationError)
        .map((r) => {
          if (r.duplicate) {
            const decision = dupResolutions[r.index] || "skip";
            return {
              ...r.payload,
              duplicateResolution: decision,
              matchedCompanyId: r.duplicate.existingCompanyId,
            };
          }
          return r.payload;
        });

      const res = await importCompaniesCsvAction(workspaceId, finalPayload);
      if (!res.success || !res.data) {
        toast.error(res.error || "CSV import failed");
        return;
      }
      setSummary(res.data);
      setStep(4);
      toast.success("CSV import completed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) resetWizard();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Upload className="h-4 w-4" />
          Import CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-blue-600" />
            Import Companies & Contacts from CSV
          </DialogTitle>
          <DialogDescription>
            Step {step} of 4 —{" "}
            {step === 1
              ? "Upload CSV file"
              : step === 2
              ? "Preview & map incoming columns"
              : step === 3
              ? "Review validation errors & potential duplicates"
              : "Import summary"}
          </DialogDescription>
        </DialogHeader>

        {/* STEP 1: Upload */}
        {step === 1 && (
          <div className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center hover:border-blue-400 hover:bg-blue-50/30 transition-colors">
              <Upload className="h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-800">
                Click to choose a CSV file (up to 500 rows)
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Supported columns: Company Name, Industry, Website, City, Contact Name, Designation,
                Email, Phone, LinkedIn URL.
              </p>
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
              />
            </label>
          </div>
        )}

        {/* STEP 2: Preview & Column Mapping */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <span>
                File: <strong className="text-slate-900">{fileName}</strong> ({rawRows.length} rows
                detected)
              </span>
              <Button variant="ghost" size="sm" onClick={resetWizard}>
                Choose different file
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {TARGET_FIELDS.map((field) => (
                <div key={field.key} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-700">{field.label}</span>
                  <select
                    value={columnMap[field.key]}
                    onChange={(e) =>
                      setColumnMap((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="h-8 w-44 rounded-md border border-input bg-white px-2 text-xs"
                  >
                    <option value="">— Ignore —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-700">
                Data Preview (first 3 rows)
              </p>
              <div className="rounded-md border border-slate-200">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {headers.slice(0, 5).map((h) => (
                        <TableHead key={h}>{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rawRows.slice(0, 3).map((r, i) => (
                      <TableRow key={i}>
                        {headers.slice(0, 5).map((h) => (
                          <TableCell key={h} className="text-xs">
                            {r[h] || "—"}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button
                variant="navy"
                disabled={!columnMap.companyName}
                onClick={() => setStep(3)}
              >
                Validate & Check Duplicates
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* STEP 3: Validation & Duplicate Review */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-xs text-emerald-700">Ready to Create</p>
                <p className="text-xl font-semibold text-emerald-900 tabular-nums">
                  {cleanRows.length}
                </p>
              </div>
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs text-amber-800">Potential Duplicates</p>
                <p className="text-xl font-semibold text-amber-900 tabular-nums">
                  {duplicateRows.length}
                </p>
              </div>
              <div className="rounded-md border border-rose-200 bg-rose-50 p-3">
                <p className="text-xs text-rose-700">Validation Errors</p>
                <p className="text-xl font-semibold text-rose-900 tabular-nums">
                  {invalidRows.length}
                </p>
              </div>
            </div>

            {duplicateRows.length > 0 && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Duplicate Review — Existing records will never be silently overwritten
                </p>
                <div className="max-h-48 overflow-y-auto rounded-md border border-slate-200">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Incoming Row</TableHead>
                        <TableHead>Matched Existing</TableHead>
                        <TableHead>Match Signal</TableHead>
                        <TableHead>Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {duplicateRows.map((row) => (
                        <TableRow key={row.index}>
                          <TableCell className="text-xs font-medium">
                            {row.payload.companyName}
                          </TableCell>
                          <TableCell className="text-xs">
                            {row.duplicate?.existingCompanyName}
                          </TableCell>
                          <TableCell>
                            <Badge variant="warning" className="text-[11px]">
                              {row.duplicate?.reason.replace("_", " ")}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <select
                              value={dupResolutions[row.index] || "skip"}
                              onChange={(e) =>
                                setDupResolutions((prev) => ({
                                  ...prev,
                                  [row.index]: e.target.value as "skip" | "reuse_company",
                                }))
                              }
                              className="h-7 rounded border border-input bg-white px-2 text-xs"
                            >
                              <option value="skip">Skip row</option>
                              <option value="reuse_company">
                                Reuse company (+ add contact)
                              </option>
                            </select>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {invalidRows.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-rose-700">
                  Invalid Rows (will be excluded)
                </p>
                <div className="max-h-32 overflow-y-auto rounded-md border border-rose-200 bg-rose-50/50 p-2.5 text-xs text-rose-800 space-y-1">
                  {invalidRows.map((r) => (
                    <div key={r.index}>
                      Row {r.index + 2}: {r.validationError}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setStep(2)}>
                Back to Mapping
              </Button>
              <Button
                variant="navy"
                disabled={submitting || cleanRows.length + duplicateRows.length === 0}
                onClick={handleConfirmImport}
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm Import
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* STEP 4: Import Summary */}
        {step === 4 && summary && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div className="space-y-1 text-sm text-emerald-900">
                <p className="font-semibold">Import completed successfully</p>
                <p className="text-xs text-emerald-800">
                  {summary.companiesCreated} new companies created, {summary.companiesReused}{" "}
                  existing companies reused, {summary.contactsCreated} contacts added, and{" "}
                  {summary.skipped} duplicate rows skipped.
                </p>
              </div>
            </div>

            {summary.errors.length > 0 && (
              <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <p className="font-semibold mb-1">Server Errors ({summary.errors.length})</p>
                {summary.errors.map((e, i) => (
                  <p key={i}>
                    Row {e.row} ({e.companyName}): {e.reason}
                  </p>
                ))}
              </div>
            )}

            <DialogFooter>
              <Button variant="navy" onClick={() => setOpen(false)}>
                Done
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
