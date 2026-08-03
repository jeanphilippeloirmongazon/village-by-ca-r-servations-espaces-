import type { MonthlyRealized } from "./types";

const MONTH_LABELS = [
  "Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc",
];

export type MonthlyTotal = { month: number; label: string; amountHT: number };

export function aggregateMonthlyTotals(rows: MonthlyRealized[]): MonthlyTotal[] {
  const totals = new Map<number, number>();
  for (const row of rows) {
    totals.set(row.month, (totals.get(row.month) ?? 0) + row.amountHT);
  }
  return Array.from(totals.entries())
    .sort(([a], [b]) => a - b)
    .map(([month, amountHT]) => ({ month, label: MONTH_LABELS[month - 1], amountHT: Math.round(amountHT * 100) / 100 }));
}

export type CumulativePoint = { month: number; label: string; realizedCumulative: number; theoreticalCumulative: number };

export function buildCumulativeSeries(monthlyTotals: MonthlyTotal[], annualBudgetTotal: number): CumulativePoint[] {
  let runningRealized = 0;
  return monthlyTotals.map(({ month, label, amountHT }) => {
    runningRealized += amountHT;
    const theoreticalCumulative = Math.round(((annualBudgetTotal / 12) * month) * 100) / 100;
    return { month, label, realizedCumulative: Math.round(runningRealized * 100) / 100, theoreticalCumulative };
  });
}
