import type { CategorySynthesis } from "@/lib/budget/types";
import { formatEUR, formatPercent } from "@/lib/budget/format";
import StatusBadge from "./StatusBadge";

export default function AlertsPanel({ rows }: { rows: CategorySynthesis[] }) {
  const alerts = rows.filter((row) => row.status === "red" || row.status === "orange");

  if (alerts.length === 0) {
    return (
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        Aucune anomalie : toutes les lignes budgétaires sont respectées.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {alerts.map((row) => (
        <li
          key={row.category.id}
          className="flex items-center justify-between gap-4 rounded-md border border-zinc-100 px-3 py-2 dark:border-zinc-800"
        >
          <div>
            <p className="text-sm font-medium">{row.category.name}</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {formatPercent(row.percentConsumed)} consommé
              {row.forecastVariance > 0 && ` · prévisionnel +${formatEUR(row.forecastVariance)}`}
            </p>
          </div>
          <StatusBadge status={row.status} />
        </li>
      ))}
    </ul>
  );
}
