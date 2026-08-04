import type { Budget, BudgetCategory } from "./types";

// Demo data used when Supabase isn't configured (see isSupabaseConfigured),
// so the dashboard is fully usable out of the box. Mirrors the same fallback
// pattern as src/lib/spaces-fallback.ts for the reservation app.

export const ORG_ID = "00000000-0000-0000-0000-000000000001";

export const FALLBACK_FISCAL_YEAR = {
  id: "fallback-fy-2026",
  organization_id: ORG_ID,
  year: 2026,
  starts_on: "2026-01-01",
  ends_on: "2026-12-31",
};

// Seed for the mutable admin store (src/lib/budget/categories-fallback-store.ts).
// Kept here, exported, purely as the initial state — admin edits happen
// through that store, not by mutating these arrays.
export const SEED_CATEGORIES: BudgetCategory[] = [
  { id: "cat-loyer", organization_id: ORG_ID, code: "loyer", name: "Loyer", sort_order: 1, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-charges", organization_id: ORG_ID, code: "charges_locatives", name: "Charges locatives", sort_order: 2, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-maintenance", organization_id: ORG_ID, code: "maintenance", name: "Maintenance, entretien et réparation", sort_order: 3, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-prestataires", organization_id: ORG_ID, code: "autres_prestataires", name: "Autres prestataires", sort_order: 4, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-animation", organization_id: ORG_ID, code: "animation_reception_communication", name: "Animation, réception et communication", sort_order: 5, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-refacturation", organization_id: ORG_ID, code: "refacturation_salariale", name: "Refacturation partielle salariale", sort_order: 6, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-commun", organization_id: ORG_ID, code: "budget_commun", name: "Budget commun", sort_order: 7, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  { id: "cat-impots", organization_id: ORG_ID, code: "impots_taxes", name: "Impôts et taxes", sort_order: 8, is_active: true, created_at: "2026-01-01T00:00:00Z" },
];

export const SEED_BUDGETS: Budget[] = [
  { id: "budget-loyer", category_id: "cat-loyer", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 50000, monthly_amount_ht: 4166.67 },
  { id: "budget-charges", category_id: "cat-charges", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 23000, monthly_amount_ht: 1916.67 },
  { id: "budget-maintenance", category_id: "cat-maintenance", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 5000, monthly_amount_ht: 416.67 },
  { id: "budget-prestataires", category_id: "cat-prestataires", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 20000, monthly_amount_ht: 1666.67 },
  { id: "budget-animation", category_id: "cat-animation", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 35000, monthly_amount_ht: 2916.67 },
  { id: "budget-refacturation", category_id: "cat-refacturation", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 20000, monthly_amount_ht: 1666.67 },
  { id: "budget-commun", category_id: "cat-commun", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 6500, monthly_amount_ht: 541.67 },
  { id: "budget-impots", category_id: "cat-impots", fiscal_year_id: FALLBACK_FISCAL_YEAR.id, annual_amount_ht: 7500, monthly_amount_ht: 625 },
];

// A pure linear extrapolation (realized ÷ theoretical rate) always forecasts
// past the budget the moment consumption crosses the orange margin — the
// "orange" state only exists when the forecast comes from a different method
// (moving average, manual correction) that expects spending to slow down.
// This demo illustrates that with "Charges locatives" on a 3-month-average
// forecast landing back under budget, instead of the default linear method.
export const FALLBACK_FORECAST_OVERRIDE: Record<string, number> = {
  "cat-charges": 20500,
};
