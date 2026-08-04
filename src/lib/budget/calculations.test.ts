import { describe, expect, it } from "vitest";
import {
  amountsAreConsistent,
  computeCategorySynthesis,
  computeDashboardTotals,
  forecastLastThreeMonths,
  forecastLinear,
  theoreticalConsumptionRate,
} from "./calculations";
import type { Budget, BudgetCategory } from "./types";

const category: BudgetCategory = {
  id: "cat-1",
  organization_id: "org-1",
  code: "loyer",
  name: "Loyer",
  sort_order: 1,
  is_active: true,
  created_at: "2026-01-01T00:00:00Z",
};

const budget50k: Budget = {
  id: "budget-1",
  category_id: "cat-1",
  fiscal_year_id: "fy-2026",
  annual_amount_ht: 50000,
  monthly_amount_ht: null,
};

describe("theoreticalConsumptionRate", () => {
  it("is 50% at the exact midpoint of a 365-day year", () => {
    const start = new Date(2026, 0, 1);
    const end = new Date(2026, 11, 31);
    // Day 182 of 365 (2026 is not a leap year).
    const midYear = new Date(2026, 6, 1);
    expect(theoreticalConsumptionRate(midYear, start, end)).toBeCloseTo(182 / 365, 3);
  });

  it("is 0 before the fiscal year and 1 after it", () => {
    const start = new Date(2026, 0, 1);
    const end = new Date(2026, 11, 31);
    expect(theoreticalConsumptionRate(new Date(2025, 0, 1), start, end)).toBe(0);
    expect(theoreticalConsumptionRate(new Date(2027, 0, 1), start, end)).toBe(1);
  });
});

describe("computeCategorySynthesis — status thresholds", () => {
  it("is gray when no budget is set", () => {
    const zeroBudget: Budget = { ...budget50k, annual_amount_ht: 0 };
    const row = computeCategorySynthesis({
      category,
      budget: zeroBudget,
      realizedHT: 1000,
      vat: 200,
      forecastHT: 1000,
      theoreticalRate: 0.5,
    });
    expect(row.status).toBe("gray");
    expect(row.percentConsumed).toBeNull();
  });

  it("is green when consumption is within theoretical rate + margin", () => {
    // 50% of the year elapsed, 55% consumed (within the +10 point margin).
    const row = computeCategorySynthesis({
      category,
      budget: budget50k,
      realizedHT: 27500, // 55%
      vat: 5500,
      forecastHT: 50000,
      theoreticalRate: 0.5,
    });
    expect(row.status).toBe("green");
  });

  it("is orange when consumption exceeds the margin but forecast stays under budget", () => {
    // 50% elapsed, 70% consumed: over the +10 point margin, under 100%.
    const row = computeCategorySynthesis({
      category,
      budget: budget50k,
      realizedHT: 35000, // 70%
      vat: 7000,
      forecastHT: 48000,
      theoreticalRate: 0.5,
    });
    expect(row.status).toBe("orange");
  });

  it("is red once consumption reaches 100%, even mid-year", () => {
    const row = computeCategorySynthesis({
      category,
      budget: budget50k,
      realizedHT: 50000,
      vat: 10000,
      forecastHT: 50000,
      theoreticalRate: 0.5,
    });
    expect(row.status).toBe("red");
  });

  it("is red when the forecast alone exceeds the annual budget", () => {
    const row = computeCategorySynthesis({
      category,
      budget: budget50k,
      realizedHT: 20000, // only 40% consumed
      vat: 4000,
      forecastHT: 60000, // but forecast blows past the 50k budget
      theoreticalRate: 0.5,
    });
    expect(row.status).toBe("red");
  });

  it("computes remaining HT, TTC and variance without floating point drift", () => {
    const row = computeCategorySynthesis({
      category,
      budget: budget50k,
      realizedHT: 10000.1,
      vat: 2000.02,
      forecastHT: 45000.3,
      theoreticalRate: 0.3,
    });
    expect(row.realizedTTC).toBe(12000.12);
    expect(row.remainingHT).toBe(39999.9);
    expect(row.forecastVariance).toBe(-4999.7);
  });
});

describe("forecast methods", () => {
  it("forecastLinear extrapolates realized-to-date over the theoretical rate", () => {
    expect(forecastLinear(25000, 0.5)).toBe(50000);
    expect(forecastLinear(1000, 0)).toBe(1000);
  });

  it("forecastLastThreeMonths projects the 3-month average over remaining months", () => {
    // Average of 1000/1200/800 = 1000, times 6 remaining months, plus realized.
    expect(forecastLastThreeMonths(10000, [1000, 1200, 800], 6)).toBe(16000);
  });
});

describe("amountsAreConsistent", () => {
  it("accepts an exact match", () => {
    expect(amountsAreConsistent(100, 20, 120)).toBe(true);
  });

  it("accepts a 1-cent rounding tolerance", () => {
    expect(amountsAreConsistent(100.005, 20, 120.01)).toBe(true);
  });

  it("rejects a genuine mismatch", () => {
    expect(amountsAreConsistent(100, 20, 130)).toBe(false);
  });
});

describe("computeDashboardTotals", () => {
  it("sums rows and counts statuses", () => {
    const rowGreen = computeCategorySynthesis({
      category,
      budget: budget50k,
      realizedHT: 25000,
      vat: 5000,
      forecastHT: 50000,
      theoreticalRate: 0.5,
    });
    const rowRed = computeCategorySynthesis({
      category: { ...category, id: "cat-2", code: "impots_taxes", name: "Impôts et taxes" },
      budget: { ...budget50k, id: "budget-2", category_id: "cat-2", annual_amount_ht: 7500 },
      realizedHT: 8000,
      vat: 0,
      forecastHT: 8000,
      theoreticalRate: 0.5,
    });

    const totals = computeDashboardTotals([rowGreen, rowRed]);
    expect(totals.annualBudgetHT).toBe(57500);
    expect(totals.realizedHT).toBe(33000);
    expect(totals.countGreen).toBe(1);
    expect(totals.countRed).toBe(1);
  });
});
