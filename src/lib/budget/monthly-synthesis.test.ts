import { describe, expect, it } from "vitest";
import { computeCategoryMonthlySynthesis, computeMonthlyPivot } from "./monthly-synthesis";
import type { Budget, BudgetCategory, Invoice } from "./types";

const category: BudgetCategory = {
  id: "cat-1",
  organization_id: "org-1",
  code: "loyer",
  name: "Loyer",
  sort_order: 1,
  is_active: true,
  created_at: "2026-01-01T00:00:00Z",
};

const budget: Budget = {
  id: "budget-1",
  category_id: "cat-1",
  fiscal_year_id: "fy-2026",
  annual_amount_ht: 12000,
  monthly_amount_ht: 1000,
};

function makeInvoice(overrides: Partial<Invoice>): Invoice {
  return {
    id: "inv-x",
    fiscal_year_id: "fy-2026",
    document_id: null,
    supplier_name: "Fournisseur Test",
    invoice_number: null,
    document_date: null,
    invoice_date: null,
    accounting_month: "2026-01-01",
    description: null,
    amount_ht: 1000,
    vat_amount: 200,
    amount_ttc: 1200,
    vat_rate: 20,
    currency: "EUR",
    document_type: "Facture",
    purchase_order_number: null,
    period_covered: null,
    status: "accounted",
    confidence_score: 1,
    comment: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    allocations: [
      { id: "alloc-1", invoice_id: "inv-x", category_id: "cat-1", amount_ht: 1000, vat_amount: 200, comment: null },
    ],
    ...overrides,
  };
}

describe("computeCategoryMonthlySynthesis", () => {
  it("only counts validated/accounted invoices in the month they belong to", () => {
    const invoices: Invoice[] = [
      makeInvoice({ id: "inv-jan", accounting_month: "2026-01-01", status: "accounted" }),
      makeInvoice({ id: "inv-feb", accounting_month: "2026-02-01", status: "validated" }),
      makeInvoice({
        id: "inv-mar-to-review",
        accounting_month: "2026-03-01",
        status: "to_review",
        allocations: [
          { id: "a", invoice_id: "inv-mar-to-review", category_id: "cat-1", amount_ht: 5000, vat_amount: 1000, comment: null },
        ],
      }),
    ];

    const synthesis = computeCategoryMonthlySynthesis(category, budget, invoices);

    expect(synthesis.months[0].amountHT).toBe(1000); // January
    expect(synthesis.months[1].amountHT).toBe(1000); // February
    expect(synthesis.months[2].amountHT).toBe(0); // March: to_review is excluded
    expect(synthesis.totalHT).toBe(2000);
  });

  it("accumulates cumulative HT and cumulative variance across months", () => {
    const invoices: Invoice[] = [
      makeInvoice({ id: "inv-jan", accounting_month: "2026-01-01" }),
      makeInvoice({ id: "inv-feb", accounting_month: "2026-02-01" }),
    ];
    const synthesis = computeCategoryMonthlySynthesis(category, budget, invoices);

    // Budget is 1000/month; realized 1000 in Jan and Feb, 0 after.
    expect(synthesis.months[0].cumulativeHT).toBe(1000);
    expect(synthesis.months[0].cumulativeVarianceHT).toBe(0);
    expect(synthesis.months[1].cumulativeHT).toBe(2000);
    expect(synthesis.months[2].cumulativeHT).toBe(2000); // March: no new spend
    expect(synthesis.months[2].cumulativeVarianceHT).toBe(2000 - 3000); // behind the theoretical pace
    expect(synthesis.totalVarianceHT).toBe(2000 - 12000); // full year: budget consumed for 12 months, realized for 2
  });

  it("falls back to annual/12 when no monthly budget is set", () => {
    const noMonthlyBudget: Budget = { ...budget, monthly_amount_ht: null };
    const synthesis = computeCategoryMonthlySynthesis(category, noMonthlyBudget, []);
    expect(synthesis.months[0].budgetMonthlyHT).toBe(1000); // 12000 / 12
  });

  it("handles a category with no budget at all", () => {
    const synthesis = computeCategoryMonthlySynthesis(category, null, []);
    expect(synthesis.months[0].budgetMonthlyHT).toBe(0);
    expect(synthesis.totalHT).toBe(0);
  });
});

describe("computeMonthlyPivot", () => {
  it("builds one row per category with 12 monthly HT values", () => {
    const invoices: Invoice[] = [makeInvoice({ id: "inv-jan", accounting_month: "2026-01-01" })];
    const rows = computeMonthlyPivot([category], [budget], invoices);

    expect(rows).toHaveLength(1);
    expect(rows[0].monthsHT).toHaveLength(12);
    expect(rows[0].monthsHT[0]).toBe(1000);
    expect(rows[0].totalHT).toBe(1000);
  });
});
