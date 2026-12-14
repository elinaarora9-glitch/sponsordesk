import { PACKAGE_TIERS } from "@/types/database";
import { formatCurrency } from "@/lib/utils";

export interface PackageSummaryInput {
  id: string;
  price: number;
  is_active: boolean;
  sort_order: number;
  deliverables?: { quantity: number }[];
  dealsCount?: number;
}

export interface PackageSummaryStats {
  totalTiers: number;
  activeTiers: number;
  hiddenTiers: number;
  totalDeliverableTemplates: number;
  totalDeliverableUnits: number;
  linkedDealsCount: number;
  minPaidPrice: number | null;
  maxPaidPrice: number | null;
  averagePaidPrice: number;
  hasInKindTier: boolean;
}

export function calculatePackageSummary(packages: PackageSummaryInput[]): PackageSummaryStats {
  const totalTiers = packages.length;
  let activeTiers = 0;
  let totalDeliverableTemplates = 0;
  let totalDeliverableUnits = 0;
  let linkedDealsCount = 0;
  let hasInKindTier = false;
  const paidPrices: number[] = [];

  for (const pkg of packages) {
    if (pkg.is_active) activeTiers += 1;

    const delivs = pkg.deliverables || [];
    totalDeliverableTemplates += delivs.length;
    for (const d of delivs) {
      totalDeliverableUnits += Math.max(0, Number(d.quantity) || 0);
    }

    linkedDealsCount += Math.max(0, Number(pkg.dealsCount) || 0);

    const price = Number(pkg.price) || 0;
    if (price > 0) {
      paidPrices.push(price);
    } else {
      hasInKindTier = true;
    }
  }

  const minPaidPrice = paidPrices.length > 0 ? Math.min(...paidPrices) : null;
  const maxPaidPrice = paidPrices.length > 0 ? Math.max(...paidPrices) : null;
  const averagePaidPrice =
    paidPrices.length > 0
      ? Math.round(paidPrices.reduce((sum, p) => sum + p, 0) / paidPrices.length)
      : 0;

  return {
    totalTiers,
    activeTiers,
    hiddenTiers: totalTiers - activeTiers,
    totalDeliverableTemplates,
    totalDeliverableUnits,
    linkedDealsCount,
    minPaidPrice,
    maxPaidPrice,
    averagePaidPrice,
    hasInKindTier,
  };
}

export function sortPackagesByOrder<T extends { id: string; sort_order: number; name?: string }>(
  packages: T[]
): T[] {
  return [...packages].sort((a, b) => {
    const orderDiff = (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
    if (orderDiff !== 0) return orderDiff;
    const nameDiff = (a.name || "").localeCompare(b.name || "");
    if (nameDiff !== 0) return nameDiff;
    return a.id.localeCompare(b.id);
  });
}

export function getNextSortOrder(packages: { sort_order: number }[]): number {
  if (packages.length === 0) return 1;
  const maxOrder = packages.reduce((max, p) => Math.max(max, Number(p.sort_order) || 0), 0);
  return maxOrder + 1;
}

export interface ReorderSwapResult<T extends { id: string; sort_order: number }> {
  updates: { id: string; sort_order: number }[];
  reordered: T[];
}

export function computeReorderSwap<T extends { id: string; sort_order: number; name?: string }>(
  packages: T[],
  packageId: string,
  direction: "up" | "down"
): ReorderSwapResult<T> | null {
  const ordered = sortPackagesByOrder(packages);
  const currentIndex = ordered.findIndex((p) => p.id === packageId);
  if (currentIndex === -1) return null;

  const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
  if (targetIndex < 0 || targetIndex >= ordered.length) return null;

  const swapped = [...ordered];
  const temp = swapped[currentIndex];
  swapped[currentIndex] = swapped[targetIndex];
  swapped[targetIndex] = temp;

  // Normalize contiguous 1-based sort_order so duplicate/zero values always swap cleanly
  const reordered: T[] = swapped.map((item, idx) => ({
    ...item,
    sort_order: idx + 1,
  }));

  const originalOrderById = new Map(ordered.map((p) => [p.id, Number(p.sort_order) || 0]));
  const updates = reordered
    .filter((item) => originalOrderById.get(item.id) !== item.sort_order)
    .map((item) => ({ id: item.id, sort_order: item.sort_order }));

  return { updates, reordered };
}

export function getTierLabel(tier: string): string {
  const found = PACKAGE_TIERS.find((t) => t.value === tier);
  if (found) return found.label;
  return tier
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim() || "Custom";
}

export function formatPackagePriceSummary(
  stats: Pick<PackageSummaryStats, "minPaidPrice" | "maxPaidPrice" | "hasInKindTier">,
  currency: string
): string {
  if (stats.minPaidPrice !== null && stats.maxPaidPrice !== null) {
    if (stats.minPaidPrice === stats.maxPaidPrice) {
      return formatCurrency(stats.minPaidPrice, currency);
    }
    return `${formatCurrency(stats.minPaidPrice, currency)} – ${formatCurrency(stats.maxPaidPrice, currency)}`;
  }
  return stats.hasInKindTier ? "In-Kind / Custom only" : "No priced tiers";
}
