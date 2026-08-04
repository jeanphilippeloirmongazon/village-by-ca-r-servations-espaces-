import PdfUploadZone from "@/components/budget/PdfUploadZone";

export const metadata = { title: "Import PDF — Suivi budgétaire" };

export default function ImportPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Import de factures PDF</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Texte natif du PDF si disponible, sinon OCR local (français, 5 premières pages) sur les PDF
          scannés — un OCR sans texte exploitable est marqué « à vérifier » pour saisie manuelle. Aucune
          donnée absente n&apos;est inventée : un champ incertain reste vide avec un score de confiance, et
          toute incohérence (HT + TVA ≠ TTC) bascule la facture en « À vérifier ».
        </p>
      </div>
      <PdfUploadZone />
    </div>
  );
}
