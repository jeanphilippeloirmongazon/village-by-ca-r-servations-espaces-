import type { TopExpense } from "@/lib/budget/types";
import { formatDateFR, formatEUR } from "@/lib/budget/format";

export default function TopExpensesList({ expenses }: { expenses: TopExpense[] }) {
  if (expenses.length === 0) {
    return <p className="text-sm text-zinc-500 dark:text-zinc-400">Aucune dépense enregistrée.</p>;
  }

  return (
    <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
      {expenses.map((expense) => (
        <li key={expense.invoiceId} className="flex items-center justify-between gap-4 py-3 text-sm">
          <div className="min-w-0">
            <p className="truncate font-medium">{expense.supplierName}</p>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {expense.categoryName} · {formatDateFR(expense.date)}
            </p>
          </div>
          <span className="shrink-0 tabular-nums font-semibold">{formatEUR(expense.amountTTC)}</span>
        </li>
      ))}
    </ul>
  );
}
