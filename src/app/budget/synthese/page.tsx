import Link from "next/link";
import { getFiscalYearContext } from "@/lib/budget/data";
import { getInvoicesForYear } from "@/lib/budget/invoices-data";
import { computeCategoryMonthlySynthesis, computeMonthlyPivot } from "@/lib/budget/monthly-synthesis";
import { formatEUR } from "@/lib/budget/format";

export const metadata = { title: "Synthèse mensuelle — Suivi budgétaire" };

const MONTH_LABELS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

export default async function SynthesePage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; category?: string }>;
}) {
  const params = await searchParams;
  const year = params.year ? Number(params.year) : new Date().getFullYear();

  const { categories, budgets } = await getFiscalYearContext(year);
  const invoices = await getInvoicesForYear(year);
  const pivot = computeMonthlyPivot(categories, budgets, invoices);

  const grandTotalByMonth = MONTH_LABELS.map((_, i) => pivot.reduce((acc, row) => acc + row.monthsHT[i], 0));
  const grandTotal = pivot.reduce((acc, row) => acc + row.totalHT, 0);

  const selectedCategory = categories.find((c) => c.id === params.category) ?? null;
  const selectedBudget = selectedCategory ? budgets.find((b) => b.category_id === selectedCategory.id) ?? null : null;
  const detail = selectedCategory ? computeCategoryMonthlySynthesis(selectedCategory, selectedBudget, invoices) : null;

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-semibold">Synthèse mensuelle {year}</h1>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Réalisé HT par catégorie et par mois</h2>
        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <th className="px-3 py-2">Catégorie</th>
                {MONTH_LABELS.map((label) => (
                  <th key={label} className="px-2 py-2 text-right">
                    {label}
                  </th>
                ))}
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {pivot.map((row) => (
                <tr key={row.category.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                  <td className="px-3 py-2">
                    <Link href={`?year=${year}&category=${row.category.id}`} className="font-medium hover:underline">
                      {row.category.name}
                    </Link>
                  </td>
                  {row.monthsHT.map((amount, i) => (
                    <td key={i} className="px-2 py-2 text-right tabular-nums text-xs">
                      {amount > 0 ? formatEUR(amount) : "—"}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-right tabular-nums font-medium">{formatEUR(row.totalHT)}</td>
                </tr>
              ))}
              <tr className="bg-zinc-50 font-medium dark:bg-zinc-900">
                <td className="px-3 py-2">Total</td>
                {grandTotalByMonth.map((amount, i) => (
                  <td key={i} className="px-2 py-2 text-right tabular-nums text-xs">
                    {formatEUR(amount)}
                  </td>
                ))}
                <td className="px-3 py-2 text-right tabular-nums">{formatEUR(grandTotal)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center gap-3">
          <h2 className="text-lg font-semibold">Détail mensuel par catégorie</h2>
          <form>
            <input type="hidden" name="year" value={year} />
            <select
              name="category"
              defaultValue={selectedCategory?.id ?? ""}
              className="rounded-md border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              <option value="">Choisir une catégorie…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </form>
        </div>

        {!detail ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Sélectionnez une catégorie ci-dessus pour voir le détail mensuel (HT, TVA, TTC, cumul, écarts au budget).
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                  <th className="px-3 py-2">Mois</th>
                  <th className="px-3 py-2 text-right">HT</th>
                  <th className="px-3 py-2 text-right">TVA</th>
                  <th className="px-3 py-2 text-right">TTC</th>
                  <th className="px-3 py-2 text-right">Cumul HT</th>
                  <th className="px-3 py-2 text-right">Budget mensuel</th>
                  <th className="px-3 py-2 text-right">Écart mensuel</th>
                  <th className="px-3 py-2 text-right">Écart cumulé</th>
                </tr>
              </thead>
              <tbody>
                {detail.months.map((m) => (
                  <tr key={m.month} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                    <td className="px-3 py-2">{MONTH_LABELS[m.month - 1]}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatEUR(m.amountHT)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatEUR(m.vat)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatEUR(m.amountTTC)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatEUR(m.cumulativeHT)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatEUR(m.budgetMonthlyHT)}</td>
                    <td
                      className={`px-3 py-2 text-right tabular-nums ${m.monthlyVarianceHT > 0 ? "text-red-600 dark:text-red-400" : ""}`}
                    >
                      {m.monthlyVarianceHT > 0 ? "+" : ""}
                      {formatEUR(m.monthlyVarianceHT)}
                    </td>
                    <td
                      className={`px-3 py-2 text-right tabular-nums ${m.cumulativeVarianceHT > 0 ? "text-red-600 dark:text-red-400" : ""}`}
                    >
                      {m.cumulativeVarianceHT > 0 ? "+" : ""}
                      {formatEUR(m.cumulativeVarianceHT)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-zinc-50 font-medium dark:bg-zinc-900">
                  <td className="px-3 py-2">Total annuel</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatEUR(detail.totalHT)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatEUR(detail.totalVat)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatEUR(detail.totalTTC)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatEUR(detail.totalHT)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatEUR(detail.totalBudgetHT)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">—</td>
                  <td
                    className={`px-3 py-2 text-right tabular-nums ${detail.totalVarianceHT > 0 ? "text-red-600 dark:text-red-400" : ""}`}
                  >
                    {detail.totalVarianceHT > 0 ? "+" : ""}
                    {formatEUR(detail.totalVarianceHT)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
