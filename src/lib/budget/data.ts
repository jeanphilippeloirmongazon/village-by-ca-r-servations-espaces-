import { isSupabaseConfigured, supabase } from "@/lib/supabase/client";
import {
  computeCategorySynthesis,
  computeDashboardTotals,
  theoreticalConsumptionRate,
} from "./calculations";
import { FALLBACK_FISCAL_YEAR, FALLBACK_FORECAST_OVERRIDE } from "./fallback-data";
import { listFallbackBudgets, listFallbackCategories } from "./categories-fallback-store";
import { realizedByCategory, monthlyRealizedFromInvoices, topExpensesFromInvoices } from "./invoice-aggregates";
import { getInvoicesForYear } from "./invoices-data";
import type { Budget, BudgetCategory, CategorySynthesis, DashboardTotals, Invoice, MonthlyRealized, TopExpense } from "./types";

export type FiscalYearContext = {
  fiscalYear: { id: string; year: number; startsOn: string; endsOn: string };
  categories: BudgetCategory[];
  budgets: Budget[];
};

/** Resolves the fiscal year, active categories and budgets for a given year — dual fallback/Supabase. */
export async function getFiscalYearContext(year: number): Promise<FiscalYearContext> {
  if (isSupabaseConfigured) {
    const { data: fiscalYear, error: fyError } = await supabase
      .from("fiscal_years")
      .select("*")
      .eq("year", year)
      .maybeSingle();

    if (!fyError && fiscalYear) {
      const [{ data: categories }, { data: budgets }] = await Promise.all([
        supabase.from("budget_categories").select("*").eq("is_active", true).order("sort_order"),
        supabase.from("budgets").select("*").eq("fiscal_year_id", fiscalYear.id),
      ]);

      return {
        fiscalYear: {
          id: fiscalYear.id,
          year: fiscalYear.year,
          startsOn: fiscalYear.starts_on,
          endsOn: fiscalYear.ends_on,
        },
        categories: categories ?? [],
        budgets: budgets ?? [],
      };
    }
  }

  // No Supabase configured, or no fiscal year provisioned yet: demo data.
  return {
    fiscalYear: {
      id: FALLBACK_FISCAL_YEAR.id,
      year: FALLBACK_FISCAL_YEAR.year,
      startsOn: FALLBACK_FISCAL_YEAR.starts_on,
      endsOn: FALLBACK_FISCAL_YEAR.ends_on,
    },
    categories: listFallbackCategories().filter((c) => c.is_active),
    budgets: listFallbackBudgets(FALLBACK_FISCAL_YEAR.id),
  };
}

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
 * Loads the full budget-vs-actual synthesis for the current fiscal year,
 * built from the invoices module (validated/accounted allocations only —
 * see docs/budget-tracking, section 4). Without Supabase configured, this
 * runs against the in-memory demo invoices so the dashboard is usable
 * immediately.
 */
export async function getBudgetDashboardData(today: Date = new Date()): Promise<BudgetDashboardData> {
  const { fiscalYear, categories, budgets } = await getFiscalYearContext(today.getFullYear());
  const theoreticalRate = theoreticalConsumptionRate(today, new Date(fiscalYear.startsOn), new Date(fiscalYear.endsOn));

  const invoices: Invoice[] = await getInvoicesForYear(fiscalYear.year);
  const realized = realizedByCategory(invoices);

  const rows: CategorySynthesis[] = categories.map((category) => {
    const budget = budgets.find((b) => b.category_id === category.id) ?? null;
    const { ht: realizedHT = 0, vat = 0 } = realized[category.id] ?? {};
    const linearForecastHT = theoreticalRate > 0 ? Math.round((realizedHT / theoreticalRate) * 100) / 100 : realizedHT;
    const forecastHT = FALLBACK_FORECAST_OVERRIDE[category.id] ?? linearForecastHT;

    return computeCategorySynthesis({ category, budget, realizedHT, vat, forecastHT, theoreticalRate });
  });

  const totals = computeDashboardTotals(rows);
  totals.countToReview = invoices.filter((inv) => inv.status === "to_review").length;

  return {
    fiscalYear: { year: fiscalYear.year, startsOn: fiscalYear.startsOn, endsOn: fiscalYear.endsOn },
    today,
    theoreticalRate,
    rows,
    totals,
    monthlyRealized: monthlyRealizedFromInvoices(invoices),
    topExpenses: topExpensesFromInvoices(invoices, categories),
  };
}
