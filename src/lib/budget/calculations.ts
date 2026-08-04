import Decimal from "decimal.js";
import type {
  Budget,
  BudgetCategory,
  BudgetStatus,
  CategorySynthesis,
  DashboardTotals,
  InvoiceAllocationInput,
  InvoiceStatus,
} from "./types";
import { REALIZED_STATUSES } from "./types";

/** Points added to the theoretical time-elapsed rate before a category turns orange. */
export const DEFAULT_ALERT_MARGIN_POINTS = 10;

export function toDecimal(value: number | string): Decimal {
  return new Decimal(value);
}

export function round2(value: Decimal): number {
  return value.toDecimalPlaces(2).toNumber();
}

/** Whether an invoice in this status counts toward the realized budget (section 4). */
export function isRealizedStatus(status: InvoiceStatus): boolean {
  return REALIZED_STATUSES.includes(status);
}

/**
 * The sum of an invoice's category allocations (HT) must equal its own HT
 * amount — an invoice split across categories can't allocate more or less
 * than it's actually worth.
 */
export function validateAllocationSum(
  invoiceAmountHT: number | string,
  allocations: Pick<InvoiceAllocationInput, "amount_ht">[]
): boolean {
  const sum = allocations.reduce((acc, a) => acc.plus(toDecimal(a.amount_ht)), new Decimal(0));
  return sum.minus(toDecimal(invoiceAmountHT)).abs().lessThanOrEqualTo(0.01);
}

/**
 * Prorata temporis of the fiscal year elapsed at `today`, as a 0..1 ratio.
 * Day-accurate: at day N of a 365-day year, the theoretical rate is N/365,
 * not a per-month approximation.
 */
export function theoreticalConsumptionRate(
  today: Date,
  fiscalYearStart: Date,
  fiscalYearEnd: Date
): number {
  const totalDays = daysBetween(fiscalYearStart, fiscalYearEnd) + 1;
  if (totalDays <= 0) return 0;

  if (today < fiscalYearStart) return 0;
  if (today > fiscalYearEnd) return 1;

  const elapsedDays = daysBetween(fiscalYearStart, today) + 1;

  return Math.min(1, Math.max(0, elapsedDays / totalDays));
}

function daysBetween(start: Date, end: Date): number {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const startUTC = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endUTC = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((endUTC - startUTC) / MS_PER_DAY);
}

/** Linear extrapolation of realized-to-date to a full-year forecast. */
export function forecastLinear(realizedHT: number | string, theoreticalRate: number): number {
  if (theoreticalRate <= 0) return round2(toDecimal(realizedHT));
  return round2(toDecimal(realizedHT).dividedBy(theoreticalRate));
}

/** Forecast from the average of the last 3 months of realized spend, projected over the remaining months. */
export function forecastLastThreeMonths(
  realizedHT: number | string,
  lastThreeMonthsAmountsHT: (number | string)[],
  monthsRemaining: number
): number {
  const sum = lastThreeMonthsAmountsHT.reduce((acc, v) => acc.plus(toDecimal(v)), new Decimal(0));
  const count = lastThreeMonthsAmountsHT.length || 1;
  const average = sum.dividedBy(count);
  return round2(toDecimal(realizedHT).plus(average.times(monthsRemaining)));
}

export type CategoryCalculationInput = {
  category: BudgetCategory;
  budget: Budget | null;
  realizedHT: number | string;
  vat: number | string;
  forecastHT: number | string;
  theoreticalRate: number;
  alertMarginPoints?: number;
};

export function computeCategorySynthesis({
  category,
  budget,
  realizedHT,
  vat,
  forecastHT,
  theoreticalRate,
  alertMarginPoints = DEFAULT_ALERT_MARGIN_POINTS,
}: CategoryCalculationInput): CategorySynthesis {
  const annualBudgetHT = round2(toDecimal(budget?.annual_amount_ht ?? 0));
  const realizedHTDec = toDecimal(realizedHT);
  const vatDec = toDecimal(vat);
  const realizedTTC = round2(realizedHTDec.plus(vatDec));
  const remainingHT = round2(toDecimal(annualBudgetHT).minus(realizedHTDec));
  const forecastHTRounded = round2(toDecimal(forecastHT));
  const forecastVariance = round2(toDecimal(forecastHTRounded).minus(annualBudgetHT));

  const hasBudget = annualBudgetHT > 0;
  const percentConsumed = hasBudget ? round2(realizedHTDec.dividedBy(annualBudgetHT).times(100)) : null;

  const status = computeStatus({
    hasBudget,
    percentConsumed,
    theoreticalRate,
    alertMarginPoints,
    forecastHT: forecastHTRounded,
    annualBudgetHT,
  });

  return {
    category,
    annualBudgetHT,
    realizedHT: round2(realizedHTDec),
    vat: round2(vatDec),
    realizedTTC,
    remainingHT,
    percentConsumed,
    forecastHT: forecastHTRounded,
    forecastVariance,
    status,
  };
}

function computeStatus(params: {
  hasBudget: boolean;
  percentConsumed: number | null;
  theoreticalRate: number;
  alertMarginPoints: number;
  forecastHT: number;
  annualBudgetHT: number;
}): BudgetStatus {
  const { hasBudget, percentConsumed, theoreticalRate, alertMarginPoints, forecastHT, annualBudgetHT } = params;

  if (!hasBudget || percentConsumed === null) return "gray";

  const forecastExceedsBudget = forecastHT > annualBudgetHT;

  if (percentConsumed >= 100 || forecastExceedsBudget) return "red";

  const theoreticalPercent = theoreticalRate * 100;
  if (percentConsumed <= theoreticalPercent + alertMarginPoints) return "green";

  return "orange";
}

export function computeDashboardTotals(rows: CategorySynthesis[]): DashboardTotals {
  const sum = (values: number[]) => values.reduce((acc, v) => acc.plus(v), new Decimal(0));

  const annualBudgetHT = round2(sum(rows.map((r) => r.annualBudgetHT)));
  const realizedHT = round2(sum(rows.map((r) => r.realizedHT)));
  const vat = round2(sum(rows.map((r) => r.vat)));
  const realizedTTC = round2(sum(rows.map((r) => r.realizedTTC)));
  const remainingHT = round2(toDecimal(annualBudgetHT).minus(realizedHT));
  const percentConsumed = annualBudgetHT > 0 ? round2(toDecimal(realizedHT).dividedBy(annualBudgetHT).times(100)) : null;

  return {
    annualBudgetHT,
    realizedHT,
    vat,
    realizedTTC,
    remainingHT,
    percentConsumed,
    countGreen: rows.filter((r) => r.status === "green").length,
    countOrange: rows.filter((r) => r.status === "orange").length,
    countRed: rows.filter((r) => r.status === "red").length,
    countToReview: 0, // wired up once the invoice pipeline (module 4) exists
  };
}

/** Checks the HT + VAT = TTC invariant with a 1-cent tolerance. */
export function amountsAreConsistent(
  amountHT: number | string,
  vatAmount: number | string,
  amountTTC: number | string
): boolean {
  const diff = toDecimal(amountHT).plus(vatAmount).minus(amountTTC).abs();
  return diff.lessThanOrEqualTo(0.01);
}
