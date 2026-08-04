"use server";

import { revalidatePath } from "next/cache";
import { getFiscalYearContext } from "@/lib/budget/data";
import { processUploadedPdf } from "@/lib/budget/documents-data";
import { requireRole } from "@/lib/budget/auth";
import type { ImportResult } from "@/lib/budget/types";

export async function importPdfAction(formData: FormData): Promise<ImportResult> {
  await requireRole("manager");

  const file = formData.get("file");
  if (!(file instanceof File)) {
    throw new Error("Aucun fichier reçu.");
  }
  if (file.type && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return {
      documentId: "",
      fileName: file.name,
      status: "error",
      message: "Format non pris en charge : seuls les fichiers PDF sont acceptés.",
      invoiceId: null,
      confidenceScore: null,
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const { fiscalYear } = await getFiscalYearContext(new Date().getFullYear());

  const result = await processUploadedPdf(file.name, buffer, fiscalYear.id);

  revalidatePath("/budget/factures");
  revalidatePath("/budget/doublons");
  revalidatePath("/budget");

  return result;
}
