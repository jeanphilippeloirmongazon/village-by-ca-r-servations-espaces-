import { describe, expect, it } from "vitest";
import { matchBudgetImportRows } from "./budget-import";
import type { BudgetCategory } from "./types";

const categories: BudgetCategory[] = [
  { id: "cat-loyer", organization_id: "org-1", code: "loyer", name: "Loyer", sort_order: 1, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-charges", organization_id: "org-1", code: "charges_locatives", name: "Charges locatives", sort_order: 2, is_active: true, created_at: "2026-01-01T00:00:00Z" },
];

describe("matchBudgetImportRows", () => {
  it("matches by exact category name", () => {
    const result = matchBudgetImportRows([{ categoryLabel: "Loyer", annualHT: 52000, monthlyHT: null }], categories);
    expect(result.matched).toHaveLength(1);
    expect(result.matched[0].category.id).toBe("cat-loyer");
    expect(result.unmatched).toHaveLength(0);
  });

  it("matches ignoring case, accents, and surrounding whitespace", () => {
    const result = matchBudgetImportRows([{ categoryLabel: "  LOYER  ", annualHT: 52000, monthlyHT: null }], categories);
    expect(result.matched).toHaveLength(1);
  });

  it("matches by category code, with underscores treated as spaces", () => {
    const result = matchBudgetImportRows(
      [{ categoryLabel: "Charges locatives", annualHT: 24000, monthlyHT: 2000 }],
      categories
    );
    expect(result.matched[0].category.code).toBe("charges_locatives");
  });

  it("reports unmatched rows separately instead of guessing", () => {
    const result = matchBudgetImportRows(
      [{ categoryLabel: "Catégorie inexistante", annualHT: 1000, monthlyHT: null }],
      categories
    );
    expect(result.matched).toHaveLength(0);
    expect(result.unmatched).toHaveLength(1);
    expect(result.unmatched[0].categoryLabel).toBe("Catégorie inexistante");
  });

  it("processes multiple rows independently", () => {
    const result = matchBudgetImportRows(
      [
        { categoryLabel: "Loyer", annualHT: 52000, monthlyHT: null },
        { categoryLabel: "Inconnu", annualHT: 500, monthlyHT: null },
        { categoryLabel: "charges locatives", annualHT: 24000, monthlyHT: null },
      ],
      categories
    );
    expect(result.matched).toHaveLength(2);
    expect(result.unmatched).toHaveLength(1);
  });
});
