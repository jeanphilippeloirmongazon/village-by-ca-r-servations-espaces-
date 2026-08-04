import type { InvoiceStatus } from "@/lib/budget/types";
import { INVOICE_STATUSES } from "@/lib/budget/types";

const STATUS_CLASSNAMES: Record<InvoiceStatus, string> = {
  imported: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  processing: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
  to_review: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  validated: "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-400",
  accounted: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
  rejected: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400",
  duplicate: "bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-400",
  excluded: "bg-zinc-100 text-zinc-500 line-through dark:bg-zinc-800 dark:text-zinc-500",
};

export default function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const label = INVOICE_STATUSES.find((s) => s.value === status)?.label ?? status;
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_CLASSNAMES[status]}`}>
      {label}
    </span>
  );
}
