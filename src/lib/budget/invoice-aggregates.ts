import Decimal from "decimal.js";
import { isRealizedStatus, round2 } from "./calculations";
import type { BudgetCategory, Invoice, MonthlyRealized, TopExpense } from "./types";

/** Sum of realized (validated/accounted) allocations per category, for the whole fiscal year. */
export function realizedByCategory(invoices: Invoice[]): Record<string, { ht: number; vat: number }> {
  const totals: Record<string, { ht: Decimal; vat: Decimal }> = {};

  for (const invoice of invoices) {
    if (!isRealizedStatus(invoice.status)) continue;
    for (const allocation of invoice.allocations) {
      const entry = totals[allocation.category_id] ?? { ht: new Decimal(0), vat: new Decimal(0) };
      entry.ht = entry.ht.plus(allocation.amount_ht);
      entry.vat = entry.vat.plus(allocation.vat_amount);
      totals[allocation.category_id] = entry;
    }
  }

  return Object.fromEntries(
    Object.entries(totals).map(([categoryId, { ht, vat }]) => [categoryId, { ht: round2(ht), vat: round2(vat) }])
  );
}

/** Per-category, per-month realized amounts, feeding the monthly consumption / cumulative charts. */
export function monthlyRealizedFromInvoices(invoices: Invoice[]): MonthlyRealized[] {
  const totals = new Map<string, { amountHT: Decimal; vat: Decimal }>();

  for (const invoice of invoices) {
    if (!isRealizedStatus(invoice.status)) continue;
    const month = Number(invoice.accounting_month.slice(5, 7));

    for (const allocation of invoice.allocations) {
      const key = `${month}:${allocation.category_id}`;
      const entry = totals.get(key) ?? { amountHT: new Decimal(0), vat: new Decimal(0) };
      entry.amountHT = entry.amountHT.plus(allocation.amount_ht);
      entry.vat = entry.vat.plus(allocation.vat_amount);
      totals.set(key, entry);
    }
  }

  return Array.from(totals.entries()).map(([key, { amountHT, vat }]) => {
    const [month, categoryId] = key.split(":");
    return { month: Number(month), categoryId, amountHT: round2(amountHT), vat: round2(vat) };
  });
}

/** The 5 largest realized expenses, most recent first on ties. */
export function topExpensesFromInvoices(
  invoices: Invoice[],
  categories: BudgetCategory[],
  limit = 5
): TopExpense[] {
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  return invoices
    .filter((inv) => isRealizedStatus(inv.status))
    .map((inv) => {
      const categoryNames = Array.from(new Set(inv.allocations.map((a) => categoryNameById.get(a.category_id))));
      const categoryName =
        categoryNames.length === 0
          ? "Non catégorisé"
          : categoryNames.length === 1
            ? (categoryNames[0] ?? "Non catégorisé")
            : "Plusieurs catégories";

      return {
        invoiceId: inv.id,
        supplierName: inv.supplier_name,
        categoryName,
        date: inv.invoice_date ?? inv.accounting_month,
        amountTTC: inv.amount_ttc,
      };
    })
    .sort((a, b) => b.amountTTC - a.amountTTC)
    .slice(0, limit);
}
