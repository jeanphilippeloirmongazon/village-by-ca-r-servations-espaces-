"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { amountsAreConsistent } from "@/lib/budget/calculations";
import { createInvoice, deleteInvoice, updateInvoice, bulkUpdateStatus } from "@/lib/budget/invoices-data";
import { excludeInvoice } from "@/lib/budget/exclusions-data";
import { requireRole } from "@/lib/budget/auth";
import type { ExclusionReason, InvoiceAllocationInput, InvoiceInput, InvoiceStatus } from "@/lib/budget/types";

function parseInvoiceInput(formData: FormData, fiscalYearId: string): InvoiceInput {
  const amountHT = Number(formData.get("amount_ht"));
  const vatAmount = Number(formData.get("vat_amount"));
  const amountTTC = Number(formData.get("amount_ttc"));
  const allocations: InvoiceAllocationInput[] = JSON.parse(String(formData.get("allocations_json") ?? "[]"));
  const monthInput = String(formData.get("accounting_month_input") ?? ""); // "YYYY-MM"
  const requestedStatus = String(formData.get("status")) as InvoiceStatus;

  // Server-side enforcement of section 4's rule: an inconsistent invoice is
  // never auto-validated, regardless of what the form's status field says.
  const status = amountsAreConsistent(amountHT, vatAmount, amountTTC) ? requestedStatus : "to_review";

  return {
    fiscal_year_id: fiscalYearId,
    supplier_name: String(formData.get("supplier_name") ?? ""),
    invoice_number: (formData.get("invoice_number") as string) || null,
    document_date: (formData.get("document_date") as string) || null,
    invoice_date: (formData.get("invoice_date") as string) || null,
    accounting_month: monthInput ? `${monthInput}-01` : new Date().toISOString().slice(0, 7) + "-01",
    description: (formData.get("description") as string) || null,
    amount_ht: amountHT,
    vat_amount: vatAmount,
    amount_ttc: amountTTC,
    vat_rate: amountHT > 0 ? Math.round((vatAmount / amountHT) * 10000) / 100 : null,
    currency: (formData.get("currency") as string) || "EUR",
    document_type: (formData.get("document_type") as string) || null,
    purchase_order_number: (formData.get("purchase_order_number") as string) || null,
    period_covered: (formData.get("period_covered") as string) || null,
    status,
    comment: (formData.get("comment") as string) || null,
    allocations,
  };
}

export async function createInvoiceAction(fiscalYearId: string, formData: FormData) {
  await requireRole("manager");
  const input = parseInvoiceInput(formData, fiscalYearId);
  const invoice = await createInvoice(input);
  revalidatePath("/budget/factures");
  revalidatePath("/budget");
  redirect(`/budget/factures/${invoice.id}`);
}

export async function updateInvoiceAction(id: string, fiscalYearId: string, formData: FormData) {
  await requireRole("manager");
  const input = parseInvoiceInput(formData, fiscalYearId);
  await updateInvoice(id, input);
  revalidatePath("/budget/factures");
  revalidatePath(`/budget/factures/${id}`);
  revalidatePath("/budget");
  redirect(`/budget/factures/${id}`);
}

export async function deleteInvoiceAction(id: string) {
  await requireRole("manager");
  await deleteInvoice(id);
  revalidatePath("/budget/factures");
  revalidatePath("/budget");
  redirect("/budget/factures");
}

export async function bulkUpdateStatusAction(formData: FormData) {
  await requireRole("manager");
  const ids = formData.getAll("ids").map(String);
  const status = String(formData.get("bulk_status")) as InvoiceStatus;
  if (ids.length > 0 && status) {
    await bulkUpdateStatus(ids, status);
  }
  revalidatePath("/budget/factures");
  revalidatePath("/budget");
}

export async function excludeInvoiceAction(invoiceId: string, formData: FormData) {
  await requireRole("manager");
  const reason = String(formData.get("reason")) as ExclusionReason;
  const comment = (formData.get("comment") as string) || null;
  await excludeInvoice({ invoiceId, reason, linkedInvoiceId: null, comment });
  revalidatePath("/budget/factures");
  revalidatePath(`/budget/factures/${invoiceId}`);
  revalidatePath("/budget/exclus");
  revalidatePath("/budget");
  redirect(`/budget/factures/${invoiceId}`);
}
