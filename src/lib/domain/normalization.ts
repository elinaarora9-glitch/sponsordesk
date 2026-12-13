const LEGAL_SUFFIX_REGEX =
  /\b(private|pvt|limited|ltd|incorporated|inc|llc|llp|corp|corporation|co)\b\.?/gi;

export function normalizeCompanyName(rawName: string): string {
  const base = (rawName || "").trim().toLowerCase();
  const withoutSuffix = base.replace(LEGAL_SUFFIX_REGEX, " ");
  const cleaned = withoutSuffix.replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned || base;
}

export function extractDomain(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim().toLowerCase();
  if (!trimmed) return null;
  const noProtocol = trimmed.replace(/^https?:\/\//, "").replace(/^www\./, "");
  const host = noProtocol.split("/")[0]?.split("?")[0]?.split(":")[0]?.trim();
  if (!host || !host.includes(".")) return null;
  return host;
}

export interface DuplicateCandidate {
  id: string;
  name: string;
  normalized_name: string;
  domain: string | null;
  contactEmails: string[];
}

export interface DuplicateMatch {
  existingCompanyId: string;
  existingCompanyName: string;
  reason: "normalized_name" | "domain" | "contact_email";
  matchedValue: string;
}

export function detectDuplicateCompany(
  incoming: { name: string; website?: string | null; contactEmail?: string | null },
  existing: DuplicateCandidate[]
): DuplicateMatch | null {
  const norm = normalizeCompanyName(incoming.name);
  const dom = extractDomain(incoming.website);
  const email = incoming.contactEmail?.trim().toLowerCase() || null;

  for (const item of existing) {
    if (norm && item.normalized_name === norm) {
      return {
        existingCompanyId: item.id,
        existingCompanyName: item.name,
        reason: "normalized_name",
        matchedValue: norm,
      };
    }
    if (dom && item.domain && item.domain.toLowerCase() === dom) {
      return {
        existingCompanyId: item.id,
        existingCompanyName: item.name,
        reason: "domain",
        matchedValue: dom,
      };
    }
    if (email && item.contactEmails.some((e) => e.toLowerCase() === email)) {
      return {
        existingCompanyId: item.id,
        existingCompanyName: item.name,
        reason: "contact_email",
        matchedValue: email,
      };
    }
  }
  return null;
}
