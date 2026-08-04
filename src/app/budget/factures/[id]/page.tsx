import { notFound } from "next/navigation";
import { getFiscalYearContext } from "@/lib/budget/data";
import { getInvoice, getInvoiceHistory } from "@/lib/budget/invoices-data";
import { EXCLUSION_REASONS, EXCLUSION_REASON_LABELS } from "@/lib/budget/types";
import InvoiceForm from "@/components/budget/InvoiceForm";
import ConfirmSubmitButton from "@/components/budget/ConfirmSubmitButton";
import { deleteInvoiceAction, excludeInvoiceAction, updateInvoiceAction } from "../actions";

export const metadata = { title: "Facture — Suivi budgétaire" };

export default async function FactureDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const invoice = await getInvoice(id);
  if (!invoice) notFound();

  const [{ categories }, history] = await Promise.all([
    getFiscalYearContext(new Date(invoice.accounting_month).getFullYear()),
    getInvoiceHistory(id),
  ]);

  const updateAction = updateInvoiceAction.bind(null, invoice.id, invoice.fiscal_year_id);
  const deleteAction = deleteInvoiceAction.bind(null, invoice.id);
  const excludeAction = excludeInvoiceAction.bind(null, invoice.id);

  return (
    <div className="flex flex-col gap-8 lg:flex-row">
      <div className="flex-1">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-semibold">{invoice.supplier_name}</h1>
          <form action={deleteAction}>
            <ConfirmSubmitButton
              confirmMessage="Supprimer définitivement cette facture ? Cette action ne peut pas être annulée depuis l'interface."
              className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
            >
              Supprimer
            </ConfirmSubmitButton>
          </form>
        </div>
        <InvoiceForm categories={categories} invoice={invoice} action={updateAction} submitLabel="Enregistrer les modifications" />
      </div>

      <aside className="w-full shrink-0 lg:w-72">
        <h2 className="mb-3 text-sm font-semibold">Historique des modifications</h2>
        {history.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Aucune modification enregistrée.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {history.map((entry) => (
              <li key={entry.id} className="rounded-md border border-zinc-100 p-3 text-sm dark:border-zinc-800">
                <p>{entry.detail}</p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {entry.actor} · {new Date(entry.created_at).toLocaleString("fr-FR")}
                </p>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 border-t border-zinc-100 pt-6 dark:border-zinc-800">
          {invoice.status === "excluded" ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Cette facture est exclue du réalisé. Voir <a href="/budget/exclus" className="underline">Documents exclus</a> pour la
              réintégrer.
            </p>
          ) : (
            <>
              <h2 className="mb-3 text-sm font-semibold">Exclure du réalisé</h2>
              <form action={excludeAction} className="flex flex-col gap-2">
                <select
                  name="reason"
                  required
                  defaultValue=""
                  className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                >
                  <option value="" disabled>
                    Motif d&apos;exclusion…
                  </option>
                  {EXCLUSION_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {EXCLUSION_REASON_LABELS[reason]}
                    </option>
                  ))}
                </select>
                <textarea
                  name="comment"
                  placeholder="Commentaire (optionnel)"
                  rows={2}
                  className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                />
                <ConfirmSubmitButton
                  confirmMessage="Exclure cette facture du réalisé ? Elle pourra être réintégrée depuis Documents exclus."
                  className="self-start rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium dark:border-zinc-700"
                >
                  Exclure
                </ConfirmSubmitButton>
              </form>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
