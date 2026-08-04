import { listAuditLog } from "@/lib/budget/audit-log";

export const metadata = { title: "Journal d'audit — Administration" };

const ACTION_LABELS: Record<string, string> = {
  insert: "Création",
  update: "Modification",
  delete: "Suppression",
  import: "Import",
};

const TABLE_LABELS: Record<string, string> = {
  budget_categories: "Catégorie budgétaire",
  budgets: "Budget",
  profiles: "Utilisateur",
};

export default async function AdminJournalPage() {
  const entries = await listAuditLog();

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        Actions d&apos;administration (catégories, budgets, utilisateurs). Les 200 dernières entrées.
      </p>

      {entries.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Aucune action enregistrée pour le moment.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Acteur</th>
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2">Table</th>
                <th className="px-3 py-2">Détail</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(entry.createdAt).toLocaleString("fr-FR")}</td>
                  <td className="px-3 py-2">{entry.actorLabel}</td>
                  <td className="px-3 py-2">{ACTION_LABELS[entry.action] ?? entry.action}</td>
                  <td className="px-3 py-2">{TABLE_LABELS[entry.tableName] ?? entry.tableName}</td>
                  <td className="px-3 py-2 text-xs text-zinc-500 dark:text-zinc-400">
                    {entry.newValue ? JSON.stringify(entry.newValue) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
