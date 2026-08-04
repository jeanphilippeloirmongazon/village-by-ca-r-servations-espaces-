import { createHash } from "node:crypto";
import { isSupabaseConfigured, supabase } from "@/lib/supabase/client";
import type { DocumentRow } from "@/lib/supabase/types";
import { amountsAreConsistent } from "./calculations";
import { ORG_ID } from "./fallback-data";
import {
  createFallbackDocument,
  findFallbackDocumentByHash,
  getFallbackDocument,
  listFallbackDocuments,
  updateFallbackDocument,
} from "./documents-fallback-store";
import { createFallbackInvoice } from "./invoices-fallback-store";
import { bulkUpdateStatus, getInvoicesForYear } from "./invoices-data";
import { scanForDuplicates } from "./duplicates-data";
import { extractNativeText } from "./pdf-extraction";
import { recognizeScannedPdf } from "./ocr";
import { blendConfidence, decideImportStatus, parseInvoiceText } from "./invoice-parser";
import type { DocumentRecord, ImportResult, Invoice, InvoiceInput } from "./types";

function mapDocumentRow(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    file_name: row.file_name,
    file_hash: row.file_hash,
    file_size_bytes: row.file_size_bytes ?? 0,
    status: row.status as DocumentRecord["status"],
    ocr_used: row.ocr_used,
    raw_text: row.raw_text,
    error_message: row.error_message,
    uploaded_at: row.uploaded_at,
    processed_at: row.processed_at,
    invoice_id: null,
    duplicate_of_document_id: row.duplicate_of_document_id,
  };
}

export async function listDocuments(): Promise<DocumentRecord[]> {
  if (!isSupabaseConfigured) return listFallbackDocuments();

  const { data, error } = await supabase
    .from("documents")
    .select("*")
    .order("uploaded_at", { ascending: false })
    .limit(100);
  if (error) throw error;

  return (data ?? []).map(mapDocumentRow);
}

export async function getDocument(id: string): Promise<DocumentRecord | null> {
  if (!isSupabaseConfigured) return getFallbackDocument(id);

  const { data, error } = await supabase.from("documents").select("*").eq("id", id).maybeSingle();
  if (error || !data) return null;
  return mapDocumentRow(data);
}

/**
 * Processes one uploaded PDF end to end: hash-based duplicate short-circuit,
 * native text extraction, heuristic parsing, consistency check, and — when
 * confident enough — creation of a draft invoice (never auto-validated; see
 * docs/budget-tracking, section 4). Category allocation is left empty for
 * the Gestionnaire to assign in the Factures screen (module 6 will suggest
 * one automatically).
 */
export async function processUploadedPdf(fileName: string, buffer: Buffer, fiscalYearId: string): Promise<ImportResult> {
  const hash = createHash("sha256").update(buffer).digest("hex");

  const existingByHash = isSupabaseConfigured
    ? (await supabase.from("documents").select("*").eq("file_hash", hash).maybeSingle()).data
    : findFallbackDocumentByHash(hash);

  if (existingByHash) {
    const duplicateDoc = await createDocument({ file_name: fileName, file_hash: `${hash}-dup-${Date.now()}`, file_size_bytes: buffer.length });
    const updated = await patchDocument(duplicateDoc.id, {
      status: "duplicate",
      duplicate_of_document_id: existingByHash.id,
      processed_at: new Date().toISOString(),
      error_message: `Empreinte numérique identique à "${existingByHash.file_name}" — déjà importé.`,
    });
    return {
      documentId: updated.id,
      fileName,
      status: "duplicate",
      message: `Doublon détecté : identique à "${existingByHash.file_name}", non intégré au réalisé.`,
      invoiceId: null,
      confidenceScore: null,
    };
  }

  const document = await createDocument({ file_name: fileName, file_hash: hash, file_size_bytes: buffer.length });
  await patchDocument(document.id, { status: "processing" });

  let extraction;
  try {
    extraction = await extractNativeText(buffer);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Fichier illisible ou non conforme au format PDF.";
    await patchDocument(document.id, { status: "error", error_message: message, processed_at: new Date().toISOString() });
    return { documentId: document.id, fileName, status: "error", message, invoiceId: null, confidenceScore: null };
  }

  if (extraction.looksScanned) {
    let ocr;
    try {
      ocr = await recognizeScannedPdf(buffer);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Échec de l'OCR sur ce document.";
      await patchDocument(document.id, { status: "error", ocr_used: true, error_message: message, processed_at: new Date().toISOString() });
      return { documentId: document.id, fileName, status: "error", message, invoiceId: null, confidenceScore: null };
    }

    if (ocr.text.trim().length < MIN_OCR_TEXT_LENGTH) {
      await patchDocument(document.id, {
        status: "to_review",
        raw_text: ocr.text || null,
        ocr_used: true,
        processed_at: new Date().toISOString(),
        error_message: "OCR exécuté mais aucun texte exploitable n'a été reconnu — saisie manuelle nécessaire.",
      });
      return {
        documentId: document.id,
        fileName,
        status: "to_review",
        message: "PDF scanné : l'OCR n'a extrait aucun texte exploitable, saisie manuelle nécessaire.",
        invoiceId: null,
        confidenceScore: ocr.confidence,
      };
    }

    const pageNote = ocr.pagesProcessed < ocr.totalPages ? ` (${ocr.pagesProcessed}/${ocr.totalPages} pages analysées)` : "";
    return finalizeParsedInvoice({
      document,
      fileName,
      fiscalYearId,
      rawText: ocr.text,
      ocrUsed: true,
      ocrConfidence: ocr.confidence,
      noteSuffix: pageNote,
    });
  }

  return finalizeParsedInvoice({
    document,
    fileName,
    fiscalYearId,
    rawText: extraction.text,
    ocrUsed: false,
    ocrConfidence: null,
    noteSuffix: "",
  });
}

/** Below this length, OCR is considered to have found nothing usable on the page(s). */
const MIN_OCR_TEXT_LENGTH = 15;

async function finalizeParsedInvoice(params: {
  document: { id: string };
  fileName: string;
  fiscalYearId: string;
  rawText: string;
  ocrUsed: boolean;
  /** Tesseract's own recognition confidence (0-1) — an independent signal blended into overall confidence. */
  ocrConfidence: number | null;
  noteSuffix: string;
}): Promise<ImportResult> {
  const { document, fileName, fiscalYearId, rawText, ocrUsed, ocrConfidence, noteSuffix } = params;

  const parsed = parseInvoiceText(rawText);
  const amountHT = parsed.amountHT.value ?? 0;
  const vatAmount = parsed.vatAmount.value ?? 0;
  const amountTTC = parsed.amountTTC.value ?? amountHT + vatAmount;
  const consistent = amountsAreConsistent(amountHT, vatAmount, amountTTC);
  const missingCoreFields = parsed.amountHT.value === null || parsed.amountTTC.value === null;
  const overallConfidence = blendConfidence(parsed.overallConfidence, ocrConfidence);
  const invoiceStatus = decideImportStatus({ consistent, missingCoreFields, confidence: overallConfidence });

  const invoiceInput: InvoiceInput = {
    fiscal_year_id: fiscalYearId,
    supplier_name: parsed.supplierName.value ?? "Fournisseur à identifier",
    invoice_number: parsed.invoiceNumber.value,
    document_date: parsed.invoiceDate.value,
    invoice_date: parsed.invoiceDate.value,
    accounting_month: parsed.invoiceDate.value ? `${parsed.invoiceDate.value.slice(0, 7)}-01` : `${new Date().toISOString().slice(0, 7)}-01`,
    description: null,
    amount_ht: amountHT,
    vat_amount: vatAmount,
    amount_ttc: amountTTC,
    vat_rate: parsed.vatRate.value,
    currency: parsed.currency.value ?? "EUR",
    document_type: "Facture",
    purchase_order_number: null,
    period_covered: null,
    status: invoiceStatus,
    comment: null,
    allocations: [], // assigned by the Gestionnaire in /budget/factures, or by module 6's classifier
  };

  const invoice = await createDraftInvoice(document.id, invoiceInput, overallConfidence);

  // The document's raw_text must be saved *before* scanning for duplicates —
  // the fuzzy comparison reads it back via invoice.document_id, including
  // for this very invoice, so an unpatched (still-null) raw_text would
  // silently drop the text-similarity signal for a same-run comparison.
  await patchDocument(document.id, {
    raw_text: rawText,
    ocr_used: ocrUsed,
    invoice_id: invoice.id,
  });

  // A probable duplicate (fuzzy match, not a hash-identical file — that's
  // already handled earlier) always holds the invoice back for review, even
  // if parsing alone was confident enough to import outright.
  const duplicateMatches = await scanForDuplicates(invoice);
  let finalStatus = invoiceStatus;
  if (duplicateMatches.length > 0 && finalStatus === "imported") {
    await bulkUpdateStatus([invoice.id], "to_review");
    finalStatus = "to_review";
  }

  await patchDocument(document.id, {
    status: finalStatus,
    processed_at: new Date().toISOString(),
  });

  const duplicateNote =
    duplicateMatches.length > 0
      ? ` Doublon probable détecté (score ${Math.round(Math.max(...duplicateMatches.map((m) => m.score)) * 100)}%) — voir /budget/doublons.`
      : "";

  return {
    documentId: document.id,
    fileName,
    status: finalStatus,
    message:
      finalStatus === "imported"
        ? `Facture importée${ocrUsed ? " (OCR)" : ""} (confiance ${Math.round(overallConfidence * 100)}%)${noteSuffix} — à catégoriser dans Factures.`
        : `À vérifier : champs incertains ou montants incohérents (confiance ${Math.round(overallConfidence * 100)}%)${noteSuffix}.${duplicateNote}`,
    invoiceId: invoice.id,
    confidenceScore: overallConfidence,
  };
}

async function createDocument(input: { file_name: string; file_hash: string; file_size_bytes: number }) {
  if (!isSupabaseConfigured) return createFallbackDocument(input);

  const { data, error } = await supabase
    .from("documents")
    .insert({
      organization_id: ORG_ID,
      file_name: input.file_name,
      storage_path: `demo/${input.file_hash}`, // real object storage wired up with auth (module 9)
      file_hash: input.file_hash,
      file_size_bytes: input.file_size_bytes,
      status: "pending",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

async function patchDocument(id: string, patch: Partial<DocumentRecord>) {
  if (!isSupabaseConfigured) {
    const updated = updateFallbackDocument(id, patch);
    if (!updated) throw new Error("Document introuvable");
    return updated;
  }
  // invoice_id isn't a real documents column (the relation is invoices.document_id) —
  // it's only tracked app-side in fallback mode's DocumentRecord.
  const { invoice_id: _invoiceId, ...dbPatch } = patch;
  const { data, error } = await supabase
    .from("documents")
    .update(dbPatch as Partial<DocumentRow>)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

async function createDraftInvoice(documentId: string, input: InvoiceInput, confidence: number): Promise<Invoice> {
  // Bypasses the manual-entry validation path (invoices-data.ts's createInvoice
  // requires at least one category allocation) — an imported draft has none
  // yet, pending categorization or module 6's automatic suggestion.
  if (!isSupabaseConfigured) {
    return createFallbackInvoice(input, { documentId, confidenceScore: confidence });
  }

  const { data, error } = await supabase
    .from("invoices")
    .insert({
      organization_id: ORG_ID,
      document_id: documentId,
      fiscal_year_id: input.fiscal_year_id,
      supplier_name: input.supplier_name,
      invoice_number: input.invoice_number,
      document_date: input.document_date,
      invoice_date: input.invoice_date,
      accounting_month: input.accounting_month,
      amount_ht: input.amount_ht,
      vat_amount: input.vat_amount,
      amount_ttc: input.amount_ttc,
      vat_rate: input.vat_rate,
      currency: input.currency,
      document_type: input.document_type,
      status: input.status,
      confidence_score: confidence,
    })
    .select("*")
    .single();
  if (error) throw error;
  return {
    ...data,
    status: data.status as Invoice["status"],
    accounting_month: data.accounting_month ?? input.accounting_month,
    allocations: [],
  };
}

// Re-exported so /budget/import can resolve invoices created by this pipeline for its recap list.
export { getInvoicesForYear };
