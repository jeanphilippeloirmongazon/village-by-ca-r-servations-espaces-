export const metadata = { title: "Export — Suivi budgétaire" };

const EXPORTS = [
  {
    type: "budget",
    title: "Budget contre réalisé",
    description: "Synthèse par catégorie : budget, réalisé, TVA, restant, prévisionnel, statut.",
  },
  {
    type: "factures",
    title: "Factures",
    description: "Liste complète des factures de l'exercice, avec catégories et statuts.",
  },
  {
    type: "synthese",
    title: "Synthèse mensuelle",
    description: "Réalisé HT par catégorie et par mois, total annuel.",
  },
  {
    type: "exclus",
    title: "Documents exclus",
    description: "Documents écartés du réalisé, motif et décision.",
  },
] as const;

export default async function ExportPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const params = await searchParams;
  const year = params.year ? Number(params.year) : new Date().getFullYear();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Export</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Export Excel (.xlsx) ou CSV des données du suivi budgétaire. L&apos;export PDF des rapports de
          synthèse n&apos;est pas encore disponible.
        </p>
      </div>

      <form className="flex items-end gap-2">
        <label className="flex flex-col gap-1 text-xs">
          <span className="font-medium text-zinc-600 dark:text-zinc-400">Exercice</span>
          <input
            type="number"
            name="year"
            defaultValue={year}
            className="w-28 rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <button type="submit" className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium dark:border-zinc-700">
          Changer d&apos;exercice
        </button>
      </form>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {EXPORTS.map((item) => (
          <div key={item.type} className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
            <h2 className="font-semibold">{item.title}</h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{item.description}</p>
            <div className="mt-3 flex gap-2">
              <a
                href={`/api/budget/export/${item.type}?format=xlsx&year=${year}`}
                className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white dark:bg-white dark:text-zinc-900"
              >
                Excel (.xlsx)
              </a>
              <a
                href={`/api/budget/export/${item.type}?format=csv&year=${year}`}
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium dark:border-zinc-700"
              >
                CSV
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
