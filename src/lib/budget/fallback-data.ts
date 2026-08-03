import type { Budget, BudgetCategory, MonthlyRealized, TopExpense } from "./types";

// Demo data used when Supabase isn't configured (see isSupabaseConfigured),
// so the dashboard is fully usable out of the box. Mirrors the same fallback
// pattern as src/lib/spaces-fallback.ts for the reservation app.

const ORG_ID = "00000000-0000-0000-0000-000000000001";

export const FALLBACK_FISCAL_YEAR = {
  id: "fallback-fy-2026",
  organization_id: ORG_ID,
  year: 2026,
  starts_on: "2026-01-01",
  ends_on: "2026-12-31",
};

export const FALLBACK_CATEGORIES: BudgetCategory[] = [
  { id: "cat-loyer", organization_id: ORG_ID, code: "loyer", name: "Loyer", sort_order: 1, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-charges", organization_id: ORG_ID, code: "charges_locatives", name: "Charges locatives", sort_order: 2, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-maintenance", organization_id: ORG_ID, code: "maintenance", name: "Maintenance, entretien et réparation", sort_order: 3, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-prestataires", organization_id: ORG_ID, code: "autres_prestataires", name: "Autres prestataires", sort_order: 4, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-animation", organization_id: ORG_ID, code: "animation_reception_communication", name: "Animation, réception et communication", sort_order: 5, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-refacturation", organization_id: ORG_ID, code: "refacturation_salariale", name: "Refacturation partielle salariale", sort_order: 6, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-commun", organization_id: ORG_ID, code: "budget_commun", name: "Budget commun", sort_order: 7, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-impots", organization_id: ORG_ID, code: "impots_taxes", name: "Impôts et taxes", sort_order: 8, is_active: true, created_at: "2026-01-01T00:00:00Z" },
];

export const FALLBACK_BUDGETS: Budget[] = [
  { id: "budget-loyer", category_id: "cat-loyer", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 50000, monthly_amount_ht: 4166.67 },
  { id: "budget-charges", category_id: "cat-charges", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 23000, monthly_amount_ht: 1916.67 },
  { id: "budget-maintenance", category_id: "cat-maintenance", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 5000, monthly_amount_ht: 416.67 },
  { id: "budget-prestataires", category_id: "cat-prestataires", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 20000, monthly_amount_ht: 1666.67 },
  { id: "budget-animation", category_id: "cat-animation", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 35000, monthly_amount_ht: 2916.67 },
  { id: "budget-refacturation", category_id: "cat-refacturation", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 20000, monthly_amount_ht: 1666.67 },
  { id: "budget-commun", category_id: "cat-commun", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 6500, monthly_amount_ht: 541.67 },
  { id: "budget-impots", category_id: "cat-impots", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 7500, monthly_amount_ht: 625 },
];

// Illustrative realized-to-date figures (roughly through July 2026), spread
// across categories to show green / orange / red / gray in the demo.
export const FALLBACK_REALIZED_HT: Record<string, number> = {
  "cat-loyer": 29166.67, // on pace, green
  "cat-charges": 16500, // ahead of pace, orange
  "cat-maintenance": 5200, // over budget, red
  "cat-prestataires": 9800, // green
  "cat-animation": 24500, // over budget, red
  "cat-refacturation": 11000, // green
  "cat-commun": 0, // no spend yet, still green (0% consumed)
  "cat-impots": 7500, // exactly at budget, red
};

export const FALLBACK_VAT_RATE = 0.2;

// A pure linear extrapolation (realized ÷ theoretical rate) always forecasts
// past the budget the moment consumption crosses the orange margin — the
// "orange" state only exists when the forecast comes from a different method
// (moving average, manual correction) that expects spending to slow down.
// This demo illustrates that with "Charges locatives" on a 3-month-average
// forecast landing back under budget, instead of the default linear method.
export const FALLBACK_FORECAST_OVERRIDE: Record<string, number> = {
  "cat-charges": 20500,
};

export const FALLBACK_MONTHLY_REALIZED: MonthlyRealized[] = FALLBACK_CATEGORIES.flatMap((category) => {
  const yearTotal = FALLBACK_REALIZED_HT[category.id] ?? 0;
  const monthsElapsed = 7; // through July
  const perMonth = yearTotal / monthsElapsed;
  return Array.from({ length: monthsElapsed }, (_, i) => ({
    month: i + 1,
    categoryId: category.id,
    amountHT: Math.round(perMonth * 100) / 100,
    vat: Math.round(perMonth * FALLBACK_VAT_RATE * 100) / 100,
  }));
});

export const FALLBACK_TOP_EXPENSES: TopExpense[] = [
  { invoiceId: "inv-1", supplierName: "SCI Village Immo", categoryName: "Loyer", date: "2026-07-01", amountTTC: 5000 * 1.2 },
  { invoiceId: "inv-2", supplierName: "Traiteur Alsace Réception", categoryName: "Animation, réception et communication", date: "2026-06-12", amountTTC: 4200 * 1.2 },
  { invoiceId: "inv-3", supplierName: "EDF Entreprises", categoryName: "Charges locatives", date: "2026-05-20", amountTTC: 3100 * 1.2 },
  { invoiceId: "inv-4", supplierName: "Cabinet Fiduciaire Est", categoryName: "Autres prestataires", date: "2026-04-15", amountTTC: 2800 * 1.2 },
  { invoiceId: "inv-5", supplierName: "Entreprise BTP Rénov", categoryName: "Maintenance, entretien et réparation", date: "2026-03-08", amountTTC: 2600 * 1.2 },
];
