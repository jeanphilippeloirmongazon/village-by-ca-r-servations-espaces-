import type { BudgetStatus } from "@/lib/budget/types";

const BAR_CLASS: Record<BudgetStatus, string> = {
  green: "bg-green-600 dark:bg-green-500",
  orange: "bg-amber-500 dark:bg-amber-400",
  red: "bg-red-600 dark:bg-red-500",
  gray: "bg-zinc-300 dark:bg-zinc-600",
};

export default function ProgressBar({
  percent,
  status,
}: {
  percent: number | null;
  status: BudgetStatus;
}) {
  const width = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
      role="progressbar"
      aria-valuenow={percent ?? 0}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full transition-[width] ${BAR_CLASS[status]}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}
