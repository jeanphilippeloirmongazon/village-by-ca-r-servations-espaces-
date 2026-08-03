import { notFound } from "next/navigation";
import { getFiscalYearContext } from "@/lib/budget/data";
import { getInvoice, getInvoiceHistory } from "@/lib/budget/invoices-data";
import InvoiceForm from "@/components/budget/InvoiceForm";
import ConfirmSubmitButton from "@/components/budget/ConfirmSubmitButton";
import { deleteInvoiceAction, updateInvoiceAction } from "../actions";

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
      </aside>
    </div>
  );
}
