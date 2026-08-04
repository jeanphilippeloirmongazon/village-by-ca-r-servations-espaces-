import { isSupabaseConfigured, supabase } from "@/lib/supabase/client";
import { getDocument } from "./documents-data";
import { bulkUpdateStatus, getInvoice } from "./invoices-data";
import { createFallbackExclusion, listFallbackExclusions, reintegrateFallbackExclusion } from "./exclusions-fallback-store";
import type { ExcludedDocument, ExclusionReason } from "./types";

async function toExcludedDocument(stored: {
  id: string;
  invoice_id: string;
  reason: string;
  linked_invoice_id: string | null;
  decided_by: string | null;
  decided_at: string;
  comment: string | null;
  reintegrated_at: string | null;
  reintegrated_by: string | null;
}): Promise<ExcludedDocument | null> {
  const invoice = await getInvoice(stored.invoice_id);
  if (!invoice) return null;
  const document = invoice.document_id ? await getDocument(invoice.document_id) : null;

  return {
    id: stored.id,
    invoice_id: stored.invoice_id,
    supplier_name: invoice.supplier_name,
    document_file_name: document?.file_name ?? null,
    reason: stored.reason as ExclusionReason,
    linked_invoice_id: stored.linked_invoice_id,
    decided_by: stored.decided_by ?? "—",
    decided_at: stored.decided_at,
    comment: stored.comment,
    reintegrated_at: stored.reintegrated_at,
    reintegrated_by: stored.reintegrated_by,
  };
}

export async function listExcludedDocuments(): Promise<ExcludedDocument[]> {
  const stored = isSupabaseConfigured
    ? ((await supabase.from("excluded_documents").select("*").order("decided_at", { ascending: false })).data ?? [])
    : listFallbackExclusions();

  const results = await Promise.all(stored.map(toExcludedDocument));
  return results.filter((r): r is ExcludedDocument => r !== null);
}

/** Excludes an invoice: records the decision and marks the invoice status "excluded" (never in the realized total). */
export async function excludeInvoice(input: {
  invoiceId: string;
  reason: ExclusionReason;
  linkedInvoiceId: string | null;
  comment: string | null;
}): Promise<void> {
  if (!isSupabaseConfigured) {
    createFallbackExclusion({
      invoice_id: input.invoiceId,
      reason: input.reason,
      linked_invoice_id: input.linkedInvoiceId,
      comment: input.comment,
    });
  } else {
    const { error } = await supabase.from("excluded_documents").insert({
      invoice_id: input.invoiceId,
      reason: input.reason,
      linked_invoice_id: input.linkedInvoiceId,
      comment: input.comment,
      decided_at: new Date().toISOString(),
    });
    if (error) throw error;
  }

  await bulkUpdateStatus([input.invoiceId], "excluded");
}

/** Reverts an exclusion: the invoice goes back to "à vérifier" so it's reconsidered, never silently re-validated. */
export async function reintegrateExclusion(exclusionId: string, invoiceId: string): Promise<void> {
  if (!isSupabaseConfigured) {
    reintegrateFallbackExclusion(exclusionId);
  } else {
    const { error } = await supabase
      .from("excluded_documents")
      .update({ reintegrated_at: new Date().toISOString() })
      .eq("id", exclusionId);
    if (error) throw error;
  }

  await bulkUpdateStatus([invoiceId], "to_review");
}
