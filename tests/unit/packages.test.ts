import { describe, expect, it } from "vitest";
import { canManagePackages } from "@/lib/auth/permissions";
import {
  calculatePackageSummary,
  computeReorderSwap,
  formatPackagePriceSummary,
  getNextSortOrder,
  getTierLabel,
  sortPackagesByOrder,
} from "@/lib/domain/packages";
import {
  packageDeliverableSchema,
  packageSchema,
} from "@/lib/validations/schemas";

describe("Package & Deliverable Template Validation Schemas", () => {
  it("validates a complete sponsorship package with deliverable templates", () => {
    const result = packageSchema.safeParse({
      name: "Title Sponsor",
      tier: "title",
      price: "600000",
      description: "Exclusive naming rights across all event collateral.",
      custom_benefits: ["Main stage keynote", "6x4m exhibition stall"],
      is_active: true,
      deliverables: [
        {
          title: "Logo on main festival poster",
          category: "Print & Offline",
          quantity: "2",
          description: "Top-center vector placement",
          due_offset_days: "-21",
        },
        {
          title: "Instagram announcement reel",
          category: "Social Media",
          quantity: 3,
        },
      ],
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.price).toBe(600000);
      expect(result.data.deliverables).toHaveLength(2);
      expect(result.data.deliverables?.[0].quantity).toBe(2);
      expect(result.data.deliverables?.[0].due_offset_days).toBe(-21);
    }
  });

  it("allows 0 price for In-Kind or custom tiers", () => {
    const result = packageSchema.safeParse({
      name: "In-Kind Beverage Partner",
      tier: "in_kind",
      price: 0,
      deliverables: [],
    });
    expect(result.success).toBe(true);
  });

  it("rejects blank package names and negative prices", () => {
    const blankName = packageSchema.safeParse({
      name: "   ",
      tier: "gold",
      price: 150000,
    });
    expect(blankName.success).toBe(false);

    const negativePrice = packageSchema.safeParse({
      name: "Gold Sponsor",
      tier: "gold",
      price: -5000,
    });
    expect(negativePrice.success).toBe(false);
  });

  it("rejects invalid deliverable rows (empty title, zero/fractional quantity, out-of-range offset)", () => {
    expect(
      packageDeliverableSchema.safeParse({
        title: "",
        category: "Digital",
        quantity: 1,
      }).success
    ).toBe(false);

    expect(
      packageDeliverableSchema.safeParse({
        title: "Website banner",
        category: "Digital",
        quantity: 0,
      }).success
    ).toBe(false);

    expect(
      packageDeliverableSchema.safeParse({
        title: "Website banner",
        category: "Digital",
        quantity: 1.5,
      }).success
    ).toBe(false);

    expect(
      packageDeliverableSchema.safeParse({
        title: "Website banner",
        category: "Digital",
        quantity: 1,
        due_offset_days: -400,
      }).success
    ).toBe(false);
  });
});

describe("Package Summary Calculations & Formatting", () => {
  it("computes active/hidden tier counts, deliverable templates, units, linked deals, and paid price stats", () => {
    const summary = calculatePackageSummary([
      {
        id: "p1",
        price: 600000,
        is_active: true,
        sort_order: 1,
        deliverables: [{ quantity: 1 }, { quantity: 6 }],
        dealsCount: 2,
      },
      {
        id: "p2",
        price: 200000,
        is_active: true,
        sort_order: 2,
        deliverables: [{ quantity: 4 }],
        dealsCount: 3,
      },
      {
        id: "p3",
        price: 0,
        is_active: false,
        sort_order: 3,
        deliverables: [],
        dealsCount: 1,
      },
    ]);

    expect(summary.totalTiers).toBe(3);
    expect(summary.activeTiers).toBe(2);
    expect(summary.hiddenTiers).toBe(1);
    expect(summary.totalDeliverableTemplates).toBe(3);
    expect(summary.totalDeliverableUnits).toBe(11);
    expect(summary.linkedDealsCount).toBe(6);
    expect(summary.minPaidPrice).toBe(200000);
    expect(summary.maxPaidPrice).toBe(600000);
    expect(summary.averagePaidPrice).toBe(400000);
    expect(summary.hasInKindTier).toBe(true);
  });

  it("handles an empty package list safely without NaN", () => {
    const summary = calculatePackageSummary([]);
    expect(summary).toEqual({
      totalTiers: 0,
      activeTiers: 0,
      hiddenTiers: 0,
      totalDeliverableTemplates: 0,
      totalDeliverableUnits: 0,
      linkedDealsCount: 0,
      minPaidPrice: null,
      maxPaidPrice: null,
      averagePaidPrice: 0,
      hasInKindTier: false,
    });
    expect(formatPackagePriceSummary(summary, "INR")).toBe("No priced tiers");
  });

  it("formats tier labels and price ranges cleanly", () => {
    expect(getTierLabel("powered_by")).toBe("Powered By");
    expect(getTierLabel("in_kind")).toBe("In-Kind");
    expect(getTierLabel("custom_vip_tier")).toBe("Custom Vip Tier");

    expect(
      formatPackagePriceSummary(
        { minPaidPrice: 50000, maxPaidPrice: 50000, hasInKindTier: false },
        "USD"
      )
    ).toBe("$50,000");

    expect(
      formatPackagePriceSummary(
        { minPaidPrice: null, maxPaidPrice: null, hasInKindTier: true },
        "INR"
      )
    ).toBe("In-Kind / Custom only");
  });
});

describe("Package Ordering & Reorder Swap Logic", () => {
  const samplePackages = [
    { id: "p3", name: "Gold", sort_order: 3 },
    { id: "p1", name: "Title", sort_order: 1 },
    { id: "p2", name: "Powered By", sort_order: 2 },
  ];

  it("sorts packages deterministically by sort_order and calculates next sort_order", () => {
    const sorted = sortPackagesByOrder(samplePackages);
    expect(sorted.map((p) => p.id)).toEqual(["p1", "p2", "p3"]);
    expect(getNextSortOrder(samplePackages)).toBe(4);
    expect(getNextSortOrder([])).toBe(1);
  });

  it("swaps a package up or down and returns only changed sort_order updates", () => {
    const movedUp = computeReorderSwap(samplePackages, "p3", "up");
    expect(movedUp).not.toBeNull();
    expect(movedUp?.reordered.map((p) => p.id)).toEqual(["p1", "p3", "p2"]);
    expect(movedUp?.updates).toEqual([
      { id: "p3", sort_order: 2 },
      { id: "p2", sort_order: 3 },
    ]);

    const movedDown = computeReorderSwap(samplePackages, "p1", "down");
    expect(movedDown).not.toBeNull();
    expect(movedDown?.reordered.map((p) => p.id)).toEqual(["p2", "p1", "p3"]);
    expect(movedDown?.updates).toEqual([
      { id: "p2", sort_order: 1 },
      { id: "p1", sort_order: 2 },
    ]);
  });

  it("returns null at top/bottom boundaries or for unknown package IDs", () => {
    expect(computeReorderSwap(samplePackages, "p1", "up")).toBeNull();
    expect(computeReorderSwap(samplePackages, "p3", "down")).toBeNull();
    expect(computeReorderSwap(samplePackages, "non-existent", "up")).toBeNull();
  });

  it("normalizes duplicate sort_order values cleanly when reordering", () => {
    const duplicateOrders = [
      { id: "a", name: "Alpha", sort_order: 0 },
      { id: "b", name: "Beta", sort_order: 0 },
      { id: "c", name: "Gamma", sort_order: 0 },
    ];

    const res = computeReorderSwap(duplicateOrders, "b", "up");
    expect(res).not.toBeNull();
    expect(res?.reordered.map((p) => ({ id: p.id, sort_order: p.sort_order }))).toEqual([
      { id: "b", sort_order: 1 },
      { id: "a", sort_order: 2 },
      { id: "c", sort_order: 3 },
    ]);
    expect(res?.updates).toHaveLength(3);
  });
});

describe("Package Management RBAC Permissions", () => {
  it("allows only workspace owner and sponsorship lead to mutate packages", () => {
    expect(canManagePackages("owner")).toBe(true);
    expect(canManagePackages("lead")).toBe(true);
    expect(canManagePackages("member")).toBe(false);
    expect(canManagePackages("viewer")).toBe(false);
  });
});
