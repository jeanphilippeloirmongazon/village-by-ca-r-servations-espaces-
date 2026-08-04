import { isSupabaseConfigured, supabase } from "@/lib/supabase/client";
import type { InvoiceAllocationRow, InvoiceRow } from "@/lib/supabase/types";
import { validateAllocationSum } from "./calculations";
import { ORG_ID } from "./fallback-data";
import {
  bulkUpdateFallbackStatus,
  createFallbackInvoice,
  deleteFallbackInvoice,
  getFallbackHistory,
  getFallbackInvoice,
  listFallbackInvoices,
  updateFallbackInvoice,
} from "./invoices-fallback-store";
import type {
  Invoice,
  InvoiceFilters,
  InvoiceHistoryEntry,
  InvoiceInput,
  InvoiceStatus,
} from "./types";

export class InvoiceValidationError extends Error {}

function assertValid(input: InvoiceInput) {
  if (!validateAllocationSum(input.amount_ht, input.allocations)) {
    throw new InvoiceValidationError(
      "La somme des ventilations par catégorie doit être égale au montant HT de la facture."
    );
  }
  if (input.allocations.length === 0) {
    throw new InvoiceValidationError("Sélectionnez au moins une catégorie budgétaire.");
  }
}

function mapRowToInvoice(row: InvoiceRow, allocationRows: InvoiceAllocationRow[]): Invoice {
  return {
    id: row.id,
    fiscal_year_id: row.fiscal_year_id,
    document_id: row.document_id,
    supplier_name: row.supplier_name,
    invoice_number: row.invoice_number,
    document_date: row.document_date,
    invoice_date: row.invoice_date,
    accounting_month: row.accounting_month ?? row.invoice_date ?? row.document_date ?? "",
    description: row.description,
    amount_ht: row.amount_ht,
    vat_amount: row.vat_amount,
    amount_ttc: row.amount_ttc,
    vat_rate: row.vat_rate,
    currency: row.currency,
    document_type: row.document_type,
    purchase_order_number: row.purchase_order_number,
    period_covered: row.period_covered,
    status: row.status as InvoiceStatus,
    confidence_score: row.confidence_score,
    comment: row.comment,
    created_at: row.created_at,
    updated_at: row.updated_at,
    allocations: allocationRows
      .filter((a) => a.invoice_id === row.id)
      .map((a) => ({
        id: a.id,
        invoice_id: a.invoice_id,
        category_id: a.category_id,
        amount_ht: a.amount_ht,
        vat_amount: a.vat_amount,
        comment: a.comment,
      })),
  };
}

export async function getInvoicesForYear(year: number): Promise<Invoice[]> {
  if (!isSupabaseConfigured) {
    return listFallbackInvoices().filter((inv) => inv.accounting_month.startsWith(String(year)));
  }

  const { data: fiscalYear } = await supabase.from("fiscal_years").select("*").eq("year", year).maybeSingle();
  if (!fiscalYear) return [];

  const [{ data: invoiceRows, error }, { data: allocationRows }] = await Promise.all([
    supabase.from("invoices").select("*").eq("fiscal_year_id", fiscalYear.id).order("invoice_date", { ascending: false }),
    supabase
      .from("invoice_allocations")
      .select("*, invoices!inner(fiscal_year_id)")
      .eq("invoices.fiscal_year_id", fiscalYear.id),
  ]);
  if (error) throw error;

  return (invoiceRows ?? []).map((row) => mapRowToInvoice(row, allocationRows ?? []));
}

/** Applies list-page filters in memory — shared between fallback and Supabase modes. */
export function applyInvoiceFilters(invoices: Invoice[], filters: InvoiceFilters): Invoice[] {
  return invoices.filter((inv) => {
    if (filters.month && Number(inv.accounting_month.slice(5, 7)) !== filters.month) return false;
    if (filters.categoryId && !inv.allocations.some((a) => a.category_id === filters.categoryId)) return false;
    if (filters.status && inv.status !== filters.status) return false;
    if (filters.documentType && inv.document_type !== filters.documentType) return false;
    if (filters.supplier && !inv.supplier_name.toLowerCase().includes(filters.supplier.toLowerCase())) return false;
    if (filters.search) {
      const needle = filters.search.toLowerCase();
      const haystack = `${inv.supplier_name} ${inv.invoice_number ?? ""} ${inv.description ?? ""}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

export async function listInvoices(filters: InvoiceFilters): Promise<Invoice[]> {
  const year = filters.year ?? new Date().getFullYear();
  const all = await getInvoicesForYear(year);
  return applyInvoiceFilters(all, filters).sort((a, b) => b.accounting_month.localeCompare(a.accounting_month));
}

export async function getInvoice(id: string): Promise<Invoice | null> {
  if (!isSupabaseConfigured) return getFallbackInvoice(id);

  const [{ data: row, error }, { data: allocationRows }] = await Promise.all([
    supabase.from("invoices").select("*").eq("id", id).maybeSingle(),
    supabase.from("invoice_allocations").select("*").eq("invoice_id", id),
  ]);
  if (error || !row) return null;
  return mapRowToInvoice(row, allocationRows ?? []);
}

export async function getInvoiceHistory(id: string): Promise<InvoiceHistoryEntry[]> {
  if (!isSupabaseConfigured) return getFallbackHistory(id);
  return []; // wired up once auth/profiles (module 9) can identify the actor
}

export async function createInvoice(input: InvoiceInput): Promise<Invoice> {
  assertValid(input);

  if (!isSupabaseConfigured) return createFallbackInvoice(input);

  const { data: row, error } = await supabase
    .from("invoices")
    .insert({
      organization_id: ORG_ID,
      fiscal_year_id: input.fiscal_year_id,
      supplier_name: input.supplier_name,
      invoice_number: input.invoice_number,
      document_date: input.document_date,
      invoice_date: input.invoice_date,
      accounting_month: input.accounting_month,
      description: input.description,
      amount_ht: input.amount_ht,
      vat_amount: input.vat_amount,
      amount_ttc: input.amount_ttc,
      vat_rate: input.vat_rate,
      currency: input.currency,
      document_type: input.document_type,
      purchase_order_number: input.purchase_order_number,
      period_covered: input.period_covered,
      status: input.status,
      confidence_score: 1,
      comment: input.comment,
    })
    .select("*")
    .single();
  if (error) throw error;

  const { data: allocationRows, error: allocError } = await supabase
    .from("invoice_allocations")
    .insert(input.allocations.map((a) => ({ invoice_id: row.id, ...a, suggested_by: "manual" })))
    .select("*");
  if (allocError) throw allocError;

  return mapRowToInvoice(row, allocationRows ?? []);
}

export async function updateInvoice(id: string, input: InvoiceInput): Promise<Invoice | null> {
  assertValid(input);

  if (!isSupabaseConfigured) return updateFallbackInvoice(id, input);

  const { data: row, error } = await supabase
    .from("invoices")
    .update({
      supplier_name: input.supplier_name,
      invoice_number: input.invoice_number,
      document_date: input.document_date,
      invoice_date: input.invoice_date,
      accounting_month: input.accounting_month,
      description: input.description,
      amount_ht: input.amount_ht,
      vat_amount: input.vat_amount,
      amount_ttc: input.amount_ttc,
      vat_rate: input.vat_rate,
      currency: input.currency,
      document_type: input.document_type,
      purchase_order_number: input.purchase_order_number,
      period_covered: input.period_covered,
      status: input.status,
      comment: input.comment,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error || !row) return null;

  await supabase.from("invoice_allocations").delete().eq("invoice_id", id);
  const { data: allocationRows, error: allocError } = await supabase
    .from("invoice_allocations")
    .insert(input.allocations.map((a) => ({ invoice_id: id, ...a, suggested_by: "manual" })))
    .select("*");
  if (allocError) throw allocError;

  return mapRowToInvoice(row, allocationRows ?? []);
}

export async function deleteInvoice(id: string): Promise<void> {
  if (!isSupabaseConfigured) {
    deleteFallbackInvoice(id);
    return;
  }
  const { error } = await supabase.from("invoices").delete().eq("id", id);
  if (error) throw error;
}

export async function bulkUpdateStatus(ids: string[], status: InvoiceStatus): Promise<number> {
  if (!isSupabaseConfigured) return bulkUpdateFallbackStatus(ids, status);

  const { error, count } = await supabase
    .from("invoices")
    .update({ status, updated_at: new Date().toISOString() })
    .in("id", ids);
  if (error) throw error;
  return count ?? ids.length;
}
