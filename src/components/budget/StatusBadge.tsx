import type { BudgetStatus } from "@/lib/budget/types";

const STATUS_CONFIG: Record<BudgetStatus, { label: string; className: string; icon: string }> = {
  green: {
    label: "Respecté",
    icon: "●",
    className: "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-400",
  },
  orange: {
    label: "À risque",
    icon: "▲",
    className: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  },
  red: {
    label: "Dépassé",
    icon: "■",
    className: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400",
  },
  gray: {
    label: "Non renseigné",
    icon: "○",
    className: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  },
};

export default function StatusBadge({ status }: { status: BudgetStatus }) {
  const config = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${config.className}`}
    >
      <span aria-hidden="true">{config.icon}</span>
      {config.label}
    </span>
  );
}
