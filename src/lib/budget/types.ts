export type BudgetCategory = {
  id: string;
  organization_id: string;
  code: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
};

export type Budget = {
  id: string;
  category_id: string;
  fiscal_year_id: string;
  annual_amount_ht: number;
  monthly_amount_ht: number | null;
};

export type ForecastMethod = "linear" | "last_3_months" | "manual";

export type BudgetStatus = "green" | "orange" | "red" | "gray";

/** One row of the budget-vs-actual synthesis table, fully computed. */
export type CategorySynthesis = {
  category: BudgetCategory;
  annualBudgetHT: number;
  realizedHT: number;
  vat: number;
  realizedTTC: number;
  remainingHT: number;
  percentConsumed: number | null; // null when budget = 0 (gray)
  forecastHT: number;
  forecastVariance: number;
  status: BudgetStatus;
};

export type DashboardTotals = {
  annualBudgetHT: number;
  realizedHT: number;
  vat: number;
  realizedTTC: number;
  remainingHT: number;
  percentConsumed: number | null;
  countGreen: number;
  countOrange: number;
  countRed: number;
  countToReview: number;
};

export type MonthlyRealized = {
  month: number; // 1-12
  categoryId: string;
  amountHT: number;
  vat: number;
};

export type TopExpense = {
  invoiceId: string;
  supplierName: string;
  categoryName: string;
  date: string;
  amountTTC: number;
};
