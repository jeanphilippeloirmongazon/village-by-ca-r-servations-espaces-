import { isSupabaseConfigured, supabase } from "@/lib/supabase/client";
import { computeDuplicateScore, isProbableDuplicate } from "./duplicate-detection";
import type { ComparableInvoice } from "./duplicate-detection";
import { getDocument } from "./documents-data";
import { getInvoice, getInvoicesForYear } from "./invoices-data";
import {
  createFallbackDuplicateCandidate,
  findFallbackDuplicateCandidate,
  getFallbackDuplicateCandidate,
  listFallbackDuplicateCandidates,
  resolveFallbackDuplicateCandidate,
} from "./duplicates-fallback-store";
import type { DuplicateCandidate, DuplicateCandidateInvoiceSummary, DuplicateSignal, Invoice } from "./types";

async function toComparable(invoice: Invoice): Promise<ComparableInvoice> {
  const document = invoice.document_id ? await getDocument(invoice.document_id) : null;
  return {
    supplier_name: invoice.supplier_name,
    invoice_number: invoice.invoice_number,
    invoice_date: invoice.invoice_date,
    amount_ttc: invoice.amount_ttc,
    document_file_name: document?.file_name ?? null,
    raw_text: document?.raw_text ?? null,
  };
}

function toSummary(invoice: Invoice, documentFileName: string | null): DuplicateCandidateInvoiceSummary {
  return {
    id: invoice.id,
    supplier_name: invoice.supplier_name,
    invoice_number: invoice.invoice_number,
    invoice_date: invoice.invoice_date,
    amount_ttc: invoice.amount_ttc,
    status: invoice.status,
    document_file_name: documentFileName,
  };
}

/**
 * Compares a freshly created/updated invoice against the other invoices in
 * its fiscal year and records any probable duplicate (score ≥ threshold —
 * see docs/budget-tracking, section 8) as a pending candidate for manual
 * review. Returns the matches found, so the caller can decide to hold the
 * invoice back from "imported" (see documents-data.ts).
 */
export async function scanForDuplicates(invoice: Invoice): Promise<{ score: number; matchedSignals: DuplicateSignal[] }[]> {
  const year = Number(invoice.accounting_month.slice(0, 4));
  const candidateInvoices = (await getInvoicesForYear(year)).filter((other) => other.id !== invoice.id);
  if (candidateInvoices.length === 0) return [];

  const comparableA = await toComparable(invoice);
  const matches: { score: number; matchedSignals: DuplicateSignal[] }[] = [];

  for (const other of candidateInvoices) {
    const comparableB = await toComparable(other);
    const result = computeDuplicateScore(comparableA, comparableB);
    if (!isProbableDuplicate(result)) continue;

    matches.push(result);

    const existing = await findExistingCandidate(invoice.id, other.id);
    if (!existing) {
      await createCandidate(invoice.id, other.id, result.score, result.matchedSignals);
    }
  }

  return matches;
}

async function findExistingCandidate(invoiceAId: string, invoiceBId: string) {
  if (!isSupabaseConfigured) return findFallbackDuplicateCandidate(invoiceAId, invoiceBId);

  const { data } = await supabase
    .from("duplicate_candidates")
    .select("id")
    .or(
      `and(invoice_a_id.eq.${invoiceAId},invoice_b_id.eq.${invoiceBId}),and(invoice_a_id.eq.${invoiceBId},invoice_b_id.eq.${invoiceAId})`
    )
    .maybeSingle();
  return data;
}

async function createCandidate(invoiceAId: string, invoiceBId: string, score: number, matchedSignals: DuplicateSignal[]) {
  if (!isSupabaseConfigured) {
    return createFallbackDuplicateCandidate({
      invoice_a_id: invoiceAId,
      invoice_b_id: invoiceBId,
      similarity_score: score,
      matched_signals: matchedSignals,
    });
  }

  const { data, error } = await supabase
    .from("duplicate_candidates")
    .insert({ invoice_a_id: invoiceAId, invoice_b_id: invoiceBId, similarity_score: score, matched_signals: matchedSignals })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

type StoredCandidateShape = {
  id: string;
  invoice_a_id: string;
  invoice_b_id: string;
  similarity_score: number;
  matched_signals: string[];
  status: string;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
};

export async function listPendingDuplicateCandidates(): Promise<DuplicateCandidate[]> {
  const stored: StoredCandidateShape[] = isSupabaseConfigured
    ? ((await supabase.from("duplicate_candidates").select("*").eq("status", "pending").order("created_at", { ascending: false })).data ?? [])
    : listFallbackDuplicateCandidates().filter((c) => c.status === "pending");

  const results: DuplicateCandidate[] = [];
  for (const candidate of stored) {
    const [invoiceA, invoiceB] = await Promise.all([getInvoice(candidate.invoice_a_id), getInvoice(candidate.invoice_b_id)]);
    if (!invoiceA || !invoiceB) continue;

    const [docA, docB] = await Promise.all([
      invoiceA.document_id ? getDocument(invoiceA.document_id) : Promise.resolve(null),
      invoiceB.document_id ? getDocument(invoiceB.document_id) : Promise.resolve(null),
    ]);

    results.push({
      id: candidate.id,
      invoice_a: toSummary(invoiceA, docA?.file_name ?? null),
      invoice_b: toSummary(invoiceB, docB?.file_name ?? null),
      similarity_score: candidate.similarity_score,
      matched_signals: candidate.matched_signals as DuplicateSignal[],
      status: candidate.status as DuplicateCandidate["status"],
      created_at: candidate.created_at,
      reviewed_at: candidate.reviewed_at,
      reviewed_by: candidate.reviewed_by,
    });
  }
  return results;
}

export async function rejectDuplicateCandidate(id: string): Promise<void> {
  if (!isSupabaseConfigured) {
    resolveFallbackDuplicateCandidate(id, "rejected");
    return;
  }
  const { error } = await supabase
    .from("duplicate_candidates")
    .update({ status: "rejected", reviewed_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function markDuplicateCandidateConfirmed(id: string): Promise<void> {
  if (!isSupabaseConfigured) {
    resolveFallbackDuplicateCandidate(id, "confirmed");
    return;
  }
  const { error } = await supabase
    .from("duplicate_candidates")
    .update({ status: "confirmed", reviewed_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function getDuplicateCandidateInvoiceIds(id: string): Promise<{ invoiceAId: string; invoiceBId: string } | null> {
  if (!isSupabaseConfigured) {
    const candidate = getFallbackDuplicateCandidate(id);
    return candidate ? { invoiceAId: candidate.invoice_a_id, invoiceBId: candidate.invoice_b_id } : null;
  }
  const { data } = await supabase.from("duplicate_candidates").select("invoice_a_id, invoice_b_id").eq("id", id).maybeSingle();
  return data ? { invoiceAId: data.invoice_a_id, invoiceBId: data.invoice_b_id } : null;
}
