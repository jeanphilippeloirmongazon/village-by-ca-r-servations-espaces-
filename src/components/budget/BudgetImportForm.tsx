"use client";

import { useState } from "react";
import type { BudgetImportResult } from "@/lib/budget/budget-import";
import { importBudgetsAction } from "@/app/budget/admin/categories/actions";

export default function BudgetImportForm() {
  const [result, setResult] = useState<(BudgetImportResult & { applied: number }) | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="font-semibold">Importer les budgets depuis Excel</h2>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Fichier .xlsx avec une colonne « Catégorie » (nom ou code) et une colonne « Budget annuel HT »
        (une colonne « Budget mensuel HT » est optionnelle). Les lignes sont associées aux catégories
        existantes par correspondance de nom — aucune catégorie n&apos;est créée automatiquement.
      </p>
      <input
        type="file"
        accept=".xlsx"
        disabled={isSubmitting}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setIsSubmitting(true);
          setError(null);
          setResult(null);
          try {
            const formData = new FormData();
            formData.set("file", file);
            const outcome = await importBudgetsAction(formData);
            setResult(outcome);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Échec de l'import.");
          } finally {
            setIsSubmitting(false);
            e.target.value = "";
          }
        }}
        className="mt-3 text-sm"
      />
      {isSubmitting && <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Import en cours…</p>}
      {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {result && (
        <div className="mt-3 text-sm">
          <p className="font-medium text-green-700 dark:text-green-400">
            {result.applied} catégorie(s) mise(s) à jour.
          </p>
          {result.unmatched.length > 0 && (
            <div className="mt-2">
              <p className="font-medium text-amber-700 dark:text-amber-400">
                {result.unmatched.length} ligne(s) non reconnue(s) :
              </p>
              <ul className="mt-1 list-inside list-disc text-zinc-500 dark:text-zinc-400">
                {result.unmatched.map((row, i) => (
                  <li key={i}>{row.categoryLabel}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
