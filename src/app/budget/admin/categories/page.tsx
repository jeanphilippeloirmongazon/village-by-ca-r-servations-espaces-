import { getFiscalYearContext } from "@/lib/budget/data";
import { listAllCategoriesWithBudgets } from "@/lib/budget/admin-categories-data";
import { formatEUR } from "@/lib/budget/format";
import BudgetImportForm from "@/components/budget/BudgetImportForm";
import { createCategoryAction, updateBudgetAction, updateCategoryAction } from "./actions";

export const metadata = { title: "Catégories & budgets — Administration" };

export default async function AdminCategoriesPage() {
  const { fiscalYear } = await getFiscalYearContext(new Date().getFullYear());
  const rows = await listAllCategoriesWithBudgets(fiscalYear.id);

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        Exercice {fiscalYear.year}. Les montants sont modifiables directement ; une catégorie désactivée
        n&apos;apparaît plus dans le dashboard ni dans les nouvelles ventilations, mais ses factures
        passées restent inchangées.
      </p>

      <BudgetImportForm />

      <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              <th className="px-3 py-2">Catégorie</th>
              <th className="px-3 py-2">Code</th>
              <th className="px-3 py-2">Budget annuel HT</th>
              <th className="px-3 py-2">Budget mensuel HT</th>
              <th className="px-3 py-2">Statut</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ category, budget }) => (
              <tr key={category.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                <td className="px-3 py-2">
                  <form action={updateCategoryAction.bind(null, category.id)} className="flex items-center gap-2">
                    <input
                      name="name"
                      defaultValue={category.name}
                      className="w-48 rounded-md border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                    />
                    <input type="hidden" name="is_active" value={category.is_active ? "on" : "off"} />
                    <button type="submit" className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                      Enregistrer
                    </button>
                  </form>
                </td>
                <td className="px-3 py-2 text-zinc-500 dark:text-zinc-400">{category.code}</td>
                <td className="px-3 py-2" colSpan={2}>
                  <form action={updateBudgetAction.bind(null, category.id, fiscalYear.id)} className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.01"
                      name="annual_amount_ht"
                      defaultValue={budget?.annual_amount_ht ?? 0}
                      className="w-28 rounded-md border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                    />
                    <input
                      type="number"
                      step="0.01"
                      name="monthly_amount_ht"
                      placeholder="mensuel"
                      defaultValue={budget?.monthly_amount_ht ?? ""}
                      className="w-24 rounded-md border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                    />
                    <button type="submit" className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                      Enregistrer
                    </button>
                    {budget && (
                      <span className="text-xs text-zinc-400">
                        (actuel : {formatEUR(budget.annual_amount_ht)})
                      </span>
                    )}
                  </form>
                </td>
                <td className="px-3 py-2">
                  <form action={updateCategoryAction.bind(null, category.id)} className="flex items-center gap-2">
                    <input type="hidden" name="name" value={category.name} />
                    <label className="flex items-center gap-1 text-xs">
                      <input type="checkbox" name="is_active" defaultChecked={category.is_active} />
                      Active
                    </label>
                    <button type="submit" className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                      Appliquer
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="font-semibold">Ajouter une catégorie</h2>
        <form action={createCategoryAction} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-zinc-600 dark:text-zinc-400">Code (identifiant unique)</span>
            <input
              name="code"
              required
              placeholder="ex. assurance"
              className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-zinc-600 dark:text-zinc-400">Nom</span>
            <input
              name="name"
              required
              placeholder="ex. Assurances"
              className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </label>
          <button type="submit" className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white dark:bg-white dark:text-zinc-900">
            Ajouter
          </button>
        </form>
      </div>
    </div>
  );
}
