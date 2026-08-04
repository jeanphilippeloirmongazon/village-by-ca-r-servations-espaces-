import Link from "next/link";
import { listPendingDuplicateCandidates } from "@/lib/budget/duplicates-data";
import { DUPLICATE_SIGNAL_LABELS } from "@/lib/budget/types";
import type { DuplicateCandidateInvoiceSummary } from "@/lib/budget/types";
import { formatEUR } from "@/lib/budget/format";
import ConfirmSubmitButton from "@/components/budget/ConfirmSubmitButton";
import { confirmDuplicateAction, rejectDuplicateAction } from "./actions";

export const metadata = { title: "Doublons — Suivi budgétaire" };

export default async function DoublonsPage() {
  const candidates = await listPendingDuplicateCandidates();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Doublons à traiter</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Factures détectées comme probablement identiques (n° de facture, montant, date, nom de fichier ou
          texte source similaires) sans avoir le même fichier source. Aucune n&apos;est intégrée au réalisé tant
          que le doublon n&apos;est pas tranché.
        </p>
      </div>

      {candidates.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Aucun doublon en attente de revue.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {candidates.map((candidate) => (
            <li key={candidate.id} className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-400">
                  Score de similarité {Math.round(candidate.similarity_score * 100)}%
                </span>
                {candidate.matched_signals.map((signal) => (
                  <span
                    key={signal}
                    className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                  >
                    {DUPLICATE_SIGNAL_LABELS[signal]}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <InvoiceCard
                  invoice={candidate.invoice_a}
                  action={confirmDuplicateAction.bind(null, candidate.id, candidate.invoice_a.id, candidate.invoice_b.id)}
                />
                <InvoiceCard
                  invoice={candidate.invoice_b}
                  action={confirmDuplicateAction.bind(null, candidate.id, candidate.invoice_b.id, candidate.invoice_a.id)}
                />
              </div>

              <form action={rejectDuplicateAction.bind(null, candidate.id)} className="mt-3">
                <button
                  type="submit"
                  className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium dark:border-zinc-700"
                >
                  Ce n&apos;est pas un doublon
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function InvoiceCard({
  invoice,
  action,
}: {
  invoice: DuplicateCandidateInvoiceSummary;
  action: (formData: FormData) => void | Promise<void>;
}) {
  return (
    <div className="rounded-md border border-zinc-100 p-3 dark:border-zinc-800">
      <Link href={`/budget/factures/${invoice.id}`} className="font-medium hover:underline">
        {invoice.supplier_name}
      </Link>
      <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
        <dt>N° facture</dt>
        <dd>{invoice.invoice_number ?? "—"}</dd>
        <dt>Date</dt>
        <dd>{invoice.invoice_date ?? "—"}</dd>
        <dt>Montant TTC</dt>
        <dd>{formatEUR(invoice.amount_ttc)}</dd>
        <dt>Fichier</dt>
        <dd className="truncate">{invoice.document_file_name ?? "—"}</dd>
      </dl>
      <form action={action} className="mt-3">
        <ConfirmSubmitButton
          confirmMessage="Exclure cette facture comme doublon ? Elle sera retirée du réalisé et pourra être réintégrée depuis Documents exclus."
          className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
        >
          Exclure celle-ci comme doublon
        </ConfirmSubmitButton>
      </form>
    </div>
  );
}
