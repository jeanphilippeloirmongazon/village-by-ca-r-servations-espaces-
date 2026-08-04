import type { CategorySynthesis } from "@/lib/budget/types";
import { formatEUR, formatPercent } from "@/lib/budget/format";
import ProgressBar from "./ProgressBar";
import StatusBadge from "./StatusBadge";

export default function CategoryTable({ rows }: { rows: CategorySynthesis[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
      <table className="w-full min-w-[860px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            <th className="px-4 py-3">Catégorie</th>
            <th className="px-4 py-3 text-right">Budget HT</th>
            <th className="px-4 py-3 text-right">Réalisé HT</th>
            <th className="px-4 py-3 text-right">TVA</th>
            <th className="px-4 py-3 text-right">Réalisé TTC</th>
            <th className="px-4 py-3 text-right">Restant HT</th>
            <th className="px-4 py-3">Consommé</th>
            <th className="px-4 py-3 text-right">Prévisionnel</th>
            <th className="px-4 py-3 text-right">Écart prév.</th>
            <th className="px-4 py-3">Statut</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.category.id}
              className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60"
            >
              <td className="px-4 py-3 font-medium">{row.category.name}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatEUR(row.annualBudgetHT)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatEUR(row.realizedHT)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatEUR(row.vat)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatEUR(row.realizedTTC)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatEUR(row.remainingHT)}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="w-24">
                    <ProgressBar percent={row.percentConsumed} status={row.status} />
                  </div>
                  <span className="tabular-nums text-xs text-zinc-500 dark:text-zinc-400">
                    {formatPercent(row.percentConsumed)}
                  </span>
                </div>
              </td>
              <td className="px-4 py-3 text-right tabular-nums">{formatEUR(row.forecastHT)}</td>
              <td
                className={`px-4 py-3 text-right tabular-nums ${
                  row.forecastVariance > 0
                    ? "text-red-600 dark:text-red-400"
                    : "text-zinc-700 dark:text-zinc-300"
                }`}
              >
                {row.forecastVariance > 0 ? "+" : ""}
                {formatEUR(row.forecastVariance)}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={row.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
