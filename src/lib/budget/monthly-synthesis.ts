import Decimal from "decimal.js";
import { isRealizedStatus, round2 } from "./calculations";
import type { Budget, BudgetCategory, CategoryMonthlySynthesis, Invoice, MonthRow } from "./types";

function monthOf(invoice: Invoice): number {
  return Number(invoice.accounting_month.slice(5, 7));
}

/** Full Jan-Déc detail (HT, TVA, TTC, cumul, budget mensuel, écarts) for one category. */
export function computeCategoryMonthlySynthesis(
  category: BudgetCategory,
  budget: Budget | null,
  invoicesForYear: Invoice[]
): CategoryMonthlySynthesis {
  const annualBudgetHT = budget?.annual_amount_ht ?? 0;
  const monthlyBudgetHT =
    budget?.monthly_amount_ht ?? (annualBudgetHT > 0 ? round2(new Decimal(annualBudgetHT).dividedBy(12)) : 0);

  const realizedInvoices = invoicesForYear.filter((inv) => isRealizedStatus(inv.status));

  let cumulativeHT = new Decimal(0);
  let cumulativeBudget = new Decimal(0);
  let totalVat = new Decimal(0);
  const months: MonthRow[] = [];

  for (let month = 1; month <= 12; month++) {
    const allocations = realizedInvoices
      .filter((inv) => monthOf(inv) === month)
      .flatMap((inv) => inv.allocations.filter((a) => a.category_id === category.id));

    const amountHT = allocations.reduce((acc, a) => acc.plus(a.amount_ht), new Decimal(0));
    const vat = allocations.reduce((acc, a) => acc.plus(a.vat_amount), new Decimal(0));

    cumulativeHT = cumulativeHT.plus(amountHT);
    cumulativeBudget = cumulativeBudget.plus(monthlyBudgetHT);
    totalVat = totalVat.plus(vat);

    months.push({
      month,
      amountHT: round2(amountHT),
      vat: round2(vat),
      amountTTC: round2(amountHT.plus(vat)),
      cumulativeHT: round2(cumulativeHT),
      budgetMonthlyHT: monthlyBudgetHT,
      monthlyVarianceHT: round2(amountHT.minus(monthlyBudgetHT)),
      cumulativeVarianceHT: round2(cumulativeHT.minus(cumulativeBudget)),
    });
  }

  return {
    category,
    months,
    totalHT: round2(cumulativeHT),
    totalVat: round2(totalVat),
    totalTTC: round2(cumulativeHT.plus(totalVat)),
    totalBudgetHT: round2(cumulativeBudget),
    totalVarianceHT: round2(cumulativeHT.minus(cumulativeBudget)),
  };
}

export type PivotRow = { category: BudgetCategory; monthsHT: number[]; totalHT: number };

/** Compact category × month (HT only) overview for the whole fiscal year. */
export function computeMonthlyPivot(
  categories: BudgetCategory[],
  budgets: Budget[],
  invoicesForYear: Invoice[]
): PivotRow[] {
  return categories.map((category) => {
    const budget = budgets.find((b) => b.category_id === category.id) ?? null;
    const synthesis = computeCategoryMonthlySynthesis(category, budget, invoicesForYear);
    return {
      category,
      monthsHT: synthesis.months.map((m) => m.amountHT),
      totalHT: synthesis.totalHT,
    };
  });
}
