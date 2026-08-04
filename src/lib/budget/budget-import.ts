import type { BudgetCategory } from "./types";

export type BudgetImportRow = {
  categoryLabel: string;
  annualHT: number;
  monthlyHT: number | null;
};

export type BudgetImportMatch = {
  category: BudgetCategory;
  annualHT: number;
  monthlyHT: number | null;
};

export type BudgetImportResult = {
  matched: BudgetImportMatch[];
  unmatched: BudgetImportRow[];
};

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ");
}

/**
 * Matches imported rows (free-text category label from the Excel file) to
 * existing budget categories by normalized name or code — the "procédure de
 * correspondance" between Excel columns and the database (section 11 of the
 * CDC). Unmatched rows are returned separately so the admin can see exactly
 * what wasn't applied, rather than guessing or creating categories silently.
 */
export function matchBudgetImportRows(rows: BudgetImportRow[], categories: BudgetCategory[]): BudgetImportResult {
  const matched: BudgetImportMatch[] = [];
  const unmatched: BudgetImportRow[] = [];

  for (const row of rows) {
    const needle = normalize(row.categoryLabel);
    const category = categories.find((c) => normalize(c.name) === needle || normalize(c.code) === needle);
    if (category) {
      matched.push({ category, annualHT: row.annualHT, monthlyHT: row.monthlyHT });
    } else {
      unmatched.push(row);
    }
  }

  return { matched, unmatched };
}
