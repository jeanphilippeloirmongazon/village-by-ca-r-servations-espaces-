import Link from "next/link";
import { listExcludedDocuments } from "@/lib/budget/exclusions-data";
import { EXCLUSION_REASON_LABELS } from "@/lib/budget/types";
import ConfirmSubmitButton from "@/components/budget/ConfirmSubmitButton";
import { getCurrentRole, hasRole } from "@/lib/budget/auth";
import { reintegrateExclusionAction } from "./actions";

export const metadata = { title: "Documents exclus — Suivi budgétaire" };

export default async function ExclusPage() {
  const exclusions = await listExcludedDocuments();
  const role = await getCurrentRole();
  const canWrite = hasRole(role, "manager");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Documents exclus</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Documents écartés du réalisé (doublons confirmés, documents non comptables, attestations…). Une
          exclusion reste réversible.
        </p>
      </div>

      {exclusions.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Aucun document exclu.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <th className="px-3 py-2">Fichier / Facture</th>
                <th className="px-3 py-2">Motif</th>
                <th className="px-3 py-2">Décidé par</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Commentaire</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {exclusions.map((exclusion) => (
                <tr key={exclusion.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                  <td className="px-3 py-2">
                    <Link href={`/budget/factures/${exclusion.invoice_id}`} className="font-medium hover:underline">
                      {exclusion.supplier_name}
                    </Link>
                    {exclusion.document_file_name && (
                      <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{exclusion.document_file_name}</p>
                    )}
                  </td>
                  <td className="px-3 py-2">{EXCLUSION_REASON_LABELS[exclusion.reason]}</td>
                  <td className="px-3 py-2">{exclusion.decided_by}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(exclusion.decided_at).toLocaleDateString("fr-FR")}</td>
                  <td className="px-3 py-2 text-zinc-500 dark:text-zinc-400">{exclusion.comment ?? "—"}</td>
                  <td className="px-3 py-2">
                    {exclusion.reintegrated_at ? (
                      <span className="text-xs text-zinc-400">
                        Réintégré le {new Date(exclusion.reintegrated_at).toLocaleDateString("fr-FR")}
                      </span>
                    ) : canWrite ? (
                      <form action={reintegrateExclusionAction.bind(null, exclusion.id, exclusion.invoice_id)}>
                        <ConfirmSubmitButton
                          confirmMessage="Réintégrer ce document ? Il repassera au statut « À vérifier »."
                          className="rounded-md border border-zinc-300 px-3 py-1 text-xs font-medium dark:border-zinc-700"
                        >
                          Réintégrer
                        </ConfirmSubmitButton>
                      </form>
                    ) : null}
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
