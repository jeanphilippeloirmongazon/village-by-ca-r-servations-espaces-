import Link from "next/link";
import { getFiscalYearContext } from "@/lib/budget/data";
import { listInvoices } from "@/lib/budget/invoices-data";
import { DOCUMENT_TYPES, INVOICE_STATUSES } from "@/lib/budget/types";
import { formatEUR } from "@/lib/budget/format";
import InvoiceStatusBadge from "@/components/budget/InvoiceStatusBadge";
import { getCurrentRole, hasRole } from "@/lib/budget/auth";
import { bulkUpdateStatusAction } from "./actions";

export const metadata = { title: "Factures — Suivi budgétaire" };

type SearchParams = {
  year?: string;
  month?: string;
  category?: string;
  status?: string;
  documentType?: string;
  q?: string;
};

export default async function FacturesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const year = params.year ? Number(params.year) : new Date().getFullYear();

  const { categories } = await getFiscalYearContext(year);
  const invoices = await listInvoices({
    year,
    month: params.month ? Number(params.month) : undefined,
    categoryId: params.category || undefined,
    status: (params.status as never) || undefined,
    documentType: params.documentType || undefined,
    search: params.q || undefined,
  });
  const role = await getCurrentRole();
  const canWrite = hasRole(role, "manager");

  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? "—";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Factures</h1>
        {canWrite && (
          <Link
            href="/budget/factures/nouvelle"
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-zinc-900"
          >
            + Nouvelle facture
          </Link>
        )}
      </div>

      <form className="flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <FilterField label="Recherche">
          <input name="q" defaultValue={params.q ?? ""} placeholder="Fournisseur, n°, libellé…" className={filterInputClass} />
        </FilterField>
        <FilterField label="Année">
          <input type="number" name="year" defaultValue={year} className={`${filterInputClass} w-24`} />
        </FilterField>
        <FilterField label="Mois">
          <select name="month" defaultValue={params.month ?? ""} className={filterInputClass}>
            <option value="">Tous</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {new Date(2026, m - 1, 1).toLocaleDateString("fr-FR", { month: "long" })}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Catégorie">
          <select name="category" defaultValue={params.category ?? ""} className={filterInputClass}>
            <option value="">Toutes</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Statut">
          <select name="status" defaultValue={params.status ?? ""} className={filterInputClass}>
            <option value="">Tous</option>
            {INVOICE_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Type">
          <select name="documentType" defaultValue={params.documentType ?? ""} className={filterInputClass}>
            <option value="">Tous</option>
            {DOCUMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </FilterField>
        <button type="submit" className="rounded-md border border-zinc-300 px-4 py-1.5 text-sm font-medium dark:border-zinc-700">
          Filtrer
        </button>
      </form>

      <FacturesTableWrapper canWrite={canWrite} count={invoices.length}>
        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full min-w-[1000px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                {canWrite && <th className="px-3 py-3"></th>}
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Fournisseur</th>
                <th className="px-3 py-3">N° facture</th>
                <th className="px-3 py-3">Catégorie(s)</th>
                <th className="px-3 py-3 text-right">HT</th>
                <th className="px-3 py-3 text-right">TVA</th>
                <th className="px-3 py-3 text-right">TTC</th>
                <th className="px-3 py-3">Contrôle</th>
                <th className="px-3 py-3">Statut</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => {
                const consistent = Math.abs(invoice.amount_ht + invoice.vat_amount - invoice.amount_ttc) <= 0.01;
                return (
                  <tr key={invoice.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                    {canWrite && (
                      <td className="px-3 py-3">
                        <input type="checkbox" name="ids" value={invoice.id} aria-label={`Sélectionner ${invoice.supplier_name}`} />
                      </td>
                    )}
                    <td className="px-3 py-3 whitespace-nowrap">{invoice.invoice_date ?? invoice.accounting_month}</td>
                    <td className="px-3 py-3">
                      <Link href={`/budget/factures/${invoice.id}`} className="font-medium hover:underline">
                        {invoice.supplier_name}
                      </Link>
                      {invoice.description && (
                        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{invoice.description}</p>
                      )}
                    </td>
                    <td className="px-3 py-3">{invoice.invoice_number ?? "—"}</td>
                    <td className="px-3 py-3">
                      {invoice.allocations.length === 0
                        ? "—"
                        : invoice.allocations.map((a) => categoryName(a.category_id)).join(", ")}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatEUR(invoice.amount_ht)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatEUR(invoice.vat_amount)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatEUR(invoice.amount_ttc)}</td>
                    <td className="px-3 py-3">
                      {consistent ? (
                        <span className="text-green-600 dark:text-green-400" title="HT + TVA = TTC">
                          ✓
                        </span>
                      ) : (
                        <span className="text-red-600 dark:text-red-400" title="HT + TVA ≠ TTC">
                          ⚠
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <InvoiceStatusBadge status={invoice.status} />
                    </td>
                  </tr>
                );
              })}
              {invoices.length === 0 && (
                <tr>
                  <td colSpan={canWrite ? 10 : 9} className="px-3 py-8 text-center text-zinc-500 dark:text-zinc-400">
                    Aucune facture ne correspond aux filtres.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </FacturesTableWrapper>
    </div>
  );
}

function FacturesTableWrapper({
  canWrite,
  count,
  children,
}: {
  canWrite: boolean;
  count: number;
  children: React.ReactNode;
}) {
  if (!canWrite) {
    return <div className="flex flex-col gap-3">{children}</div>;
  }

  return (
    <form action={bulkUpdateStatusAction} className="flex flex-col gap-3">
      <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
        <span className="text-sm text-zinc-600 dark:text-zinc-400">Sélection multiple :</span>
        <select name="bulk_status" className="rounded-md border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-950">
          {INVOICE_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-medium dark:border-zinc-700">
          Appliquer aux lignes cochées
        </button>
        <span className="ml-auto text-sm text-zinc-500 dark:text-zinc-400">{count} facture(s)</span>
      </div>
      {children}
    </form>
  );
}

const filterInputClass =
  "rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900";

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="font-medium text-zinc-600 dark:text-zinc-400">{label}</span>
      {children}
    </label>
  );
}
