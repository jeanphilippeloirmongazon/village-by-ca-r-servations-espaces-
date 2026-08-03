"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import type { DocumentStatus, ImportResult } from "@/lib/budget/types";
import { importPdfAction } from "@/app/budget/import/actions";

type FileState = {
  key: string;
  fileName: string;
  status: "waiting" | "uploading" | "done" | "error";
  result?: ImportResult;
  error?: string;
};

const STATUS_LABELS: Record<FileState["status"], string> = {
  waiting: "En attente",
  uploading: "Analyse en cours…",
  done: "Terminé",
  error: "Erreur",
};

const RESULT_BADGE: Record<DocumentStatus, string> = {
  pending: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  processing: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
  imported: "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-400",
  to_review: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  duplicate: "bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-400",
  error: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400",
};

export default function PdfUploadZone() {
  const [files, setFiles] = useState<FileState[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const processFiles = useCallback(async (fileList: FileList) => {
    const pdfFiles = Array.from(fileList).filter(
      (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );
    if (pdfFiles.length === 0) return;

    const entries: FileState[] = pdfFiles.map((f, i) => ({
      key: `${Date.now()}-${i}-${f.name}`,
      fileName: f.name,
      status: "waiting",
    }));
    setFiles((prev) => [...entries, ...prev]);
    setIsRunning(true);

    // Sequential, one at a time — a real deployment would batch this
    // through an async queue (see docs/budget-tracking, section 7) so a
    // few hundred files don't saturate a single request/function.
    for (let i = 0; i < pdfFiles.length; i++) {
      const key = entries[i].key;
      setFiles((prev) => prev.map((f) => (f.key === key ? { ...f, status: "uploading" } : f)));

      const formData = new FormData();
      formData.set("file", pdfFiles[i]);

      try {
        const result = await importPdfAction(formData);
        setFiles((prev) => prev.map((f) => (f.key === key ? { ...f, status: "done", result } : f)));
      } catch (err) {
        const message = err instanceof Error ? err.message : "Erreur inattendue lors de l'analyse.";
        setFiles((prev) => prev.map((f) => (f.key === key ? { ...f, status: "error", error: message } : f)));
      }
    }

    setIsRunning(false);
  }, []);

  const doneCount = files.filter((f) => f.status === "done" || f.status === "error").length;
  const importedCount = files.filter((f) => f.result?.status === "imported").length;
  const toReviewCount = files.filter((f) => f.result?.status === "to_review").length;
  const duplicateCount = files.filter((f) => f.result?.status === "duplicate").length;
  const errorCount = files.filter((f) => f.status === "error" || f.result?.status === "error").length;

  return (
    <div className="flex flex-col gap-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files.length > 0) processFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-10 text-center transition-colors ${
          isDragging
            ? "border-zinc-900 bg-zinc-50 dark:border-white dark:bg-zinc-900"
            : "border-zinc-300 dark:border-zinc-700"
        }`}
      >
        <p className="font-medium">Glissez-déposez vos factures PDF ici</p>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          ou cliquez pour parcourir — plusieurs fichiers à la fois
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) processFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {files.length > 0 && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Counter label="Déposés" value={files.length} />
            <Counter label="Analysés" value={doneCount} />
            <Counter label="Importés" value={importedCount} />
            <Counter label="À vérifier" value={toReviewCount} />
            <Counter label="Doublons" value={duplicateCount} />
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-zinc-900 transition-[width] dark:bg-white"
              style={{ width: `${files.length === 0 ? 0 : (doneCount / files.length) * 100}%` }}
            />
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {doneCount} / {files.length} fichier(s) traité(s)
            {errorCount > 0 && ` · ${errorCount} en erreur`}
            {isRunning && " · analyse en cours…"}
          </p>

          <ul className="flex flex-col gap-2">
            {files.map((f) => (
              <li
                key={f.key}
                className="flex items-center justify-between gap-3 rounded-md border border-zinc-100 px-3 py-2 text-sm dark:border-zinc-800"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{f.fileName}</p>
                  {f.result?.message && (
                    <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{f.result.message}</p>
                  )}
                  {f.error && <p className="truncate text-xs text-red-600 dark:text-red-400">{f.error}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {f.result?.invoiceId && (
                    <Link href={`/budget/factures/${f.result.invoiceId}`} className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                      Voir la facture
                    </Link>
                  )}
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      f.result ? RESULT_BADGE[f.result.status] : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    {f.result
                      ? { pending: "En attente", processing: "En cours", imported: "Importé", to_review: "À vérifier", duplicate: "Doublon", error: "Erreur" }[
                          f.result.status
                        ]
                      : STATUS_LABELS[f.status]}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Counter({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
