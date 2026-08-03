import { isSupabaseConfigured, supabase } from "@/lib/supabase/client";
import {
  computeCategorySynthesis,
  computeDashboardTotals,
  theoreticalConsumptionRate,
} from "./calculations";
import {
  FALLBACK_BUDGETS,
  FALLBACK_CATEGORIES,
  FALLBACK_FISCAL_YEAR,
  FALLBACK_FORECAST_OVERRIDE,
  FALLBACK_MONTHLY_REALIZED,
  FALLBACK_REALIZED_HT,
  FALLBACK_TOP_EXPENSES,
  FALLBACK_VAT_RATE,
} from "./fallback-data";
import type { CategorySynthesis, DashboardTotals, MonthlyRealized, TopExpense } from "./types";

export type BudgetDashboardData = {
  fiscalYear: { year: number; startsOn: string; endsOn: string };
  today: Date;
  theoreticalRate: number;
  rows: CategorySynthesis[];
  totals: DashboardTotals;
  monthlyRealized: MonthlyRealized[];
  topExpenses: TopExpense[];
};

/**
 * Loads the full budget-vs-actual synthesis for the current fiscal year.
 *
 * Without Supabase configured, or before the invoice pipeline (module 4+)
 * exists, this returns illustrative demo data so the dashboard is usable
 * immediately — see docs/budget-tracking for the phased delivery plan.
 */
export async function getBudgetDashboardData(today: Date = new Date()): Promise<BudgetDashboardData> {
  if (!isSupabaseConfigured) {
    return buildFallbackDashboard(today);
  }

  const { data: fiscalYear, error: fyError } = await supabase
    .from("fiscal_years")
    .select("*")
    .eq("year", today.getFullYear())
    .maybeSingle();

  if (fyError || !fiscalYear) {
    // No budget schema / fiscal year provisioned yet in this Supabase project.
    return buildFallbackDashboard(today);
  }

  const [{ data: categories }, { data: budgets }] = await Promise.all([
    supabase.from("budget_categories").select("*").eq("is_active", true).order("sort_order"),
    supabase.from("budgets").select("*").eq("fiscal_year_id", fiscalYear.id),
  ]);

  const theoreticalRate = theoreticalConsumptionRate(
    today,
    new Date(fiscalYear.starts_on),
    new Date(fiscalYear.ends_on)
  );

  // Realized amounts come from invoice_allocations once invoices are imported
  // (module 4+); until then every category shows 0 realized.
  const rows: CategorySynthesis[] = (categories ?? []).map((category) => {
    const budget = (budgets ?? []).find((b) => b.category_id === category.id) ?? null;
    return computeCategorySynthesis({
      category,
      budget,
      realizedHT: 0,
      vat: 0,
      forecastHT: 0,
      theoreticalRate,
    });
  });

  return {
    fiscalYear: { year: fiscalYear.year, startsOn: fiscalYear.starts_on, endsOn: fiscalYear.ends_on },
    today,
    theoreticalRate,
    rows,
    totals: computeDashboardTotals(rows),
    monthlyRealized: [],
    topExpenses: [],
  };
}

function buildFallbackDashboard(today: Date): BudgetDashboardData {
  const start = new Date(FALLBACK_FISCAL_YEAR.starts_on);
  const end = new Date(FALLBACK_FISCAL_YEAR.ends_on);
  const theoreticalRate = theoreticalConsumptionRate(today, start, end);

  const rows: CategorySynthesis[] = FALLBACK_CATEGORIES.map((category) => {
    const budget = FALLBACK_BUDGETS.find((b) => b.category_id === category.id) ?? null;
    const realizedHT = FALLBACK_REALIZED_HT[category.id] ?? 0;
    const vat = Math.round(realizedHT * FALLBACK_VAT_RATE * 100) / 100;
    const linearForecastHT =
      theoreticalRate > 0 ? Math.round((realizedHT / theoreticalRate) * 100) / 100 : realizedHT;
    const forecastHT = FALLBACK_FORECAST_OVERRIDE[category.id] ?? linearForecastHT;

    return computeCategorySynthesis({
      category,
      budget,
      realizedHT,
      vat,
      forecastHT,
      theoreticalRate,
    });
  });

  return {
    fiscalYear: {
      year: FALLBACK_FISCAL_YEAR.year,
      startsOn: FALLBACK_FISCAL_YEAR.starts_on,
      endsOn: FALLBACK_FISCAL_YEAR.ends_on,
    },
    today,
    theoreticalRate,
    rows,
    totals: computeDashboardTotals(rows),
    monthlyRealized: FALLBACK_MONTHLY_REALIZED,
    topExpenses: FALLBACK_TOP_EXPENSES,
  };
}
