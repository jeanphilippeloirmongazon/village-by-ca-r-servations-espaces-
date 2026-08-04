import { getGlobalStore } from "./global-store";
import type { Invoice, InvoiceHistoryEntry, InvoiceInput } from "./types";
import { FALLBACK_FISCAL_YEAR } from "./fallback-data";

// In-memory demo store, mirroring the pattern of
// src/lib/reservations-store.ts: usable out of the box without Supabase,
// lost on reload. Seeded with a realistic spread of statuses (accounted,
// validated, to_review for an HT+TVA≠TTC mismatch, duplicate, excluded,
// imported/processing) across the 8 budget categories and Jan-Jul 2026.

const FY = FALLBACK_FISCAL_YEAR.id;

function ht(amount: number) {
  return Math.round(amount * 100) / 100;
}
function vat20(amountHT: number) {
  return Math.round(amountHT * 0.2 * 100) / 100;
}
function ttc(amountHT: number, vatAmount: number) {
  return Math.round((amountHT + vatAmount) * 100) / 100;
}

function invoice(partial: {
  id: string;
  supplier: string;
  categoryId: string | null;
  month: number;
  amountHT: number;
  vatAmount?: number;
  amountTTC?: number;
  status: Invoice["status"];
  invoiceNumber?: string;
  description?: string;
  confidence?: number | null;
  documentType?: string;
}): Invoice {
  const amountHT = ht(partial.amountHT);
  const vatAmount = partial.vatAmount ?? vat20(amountHT);
  const amountTTC = partial.amountTTC ?? ttc(amountHT, vatAmount);
  const monthStr = String(partial.month).padStart(2, "0");
  const date = `2026-${monthStr}-15`;

  return {
    id: partial.id,
    fiscal_year_id: FY,
    document_id: null,
    supplier_name: partial.supplier,
    invoice_number: partial.invoiceNumber ?? null,
    document_date: date,
    invoice_date: date,
    accounting_month: `2026-${monthStr}-01`,
    description: partial.description ?? null,
    amount_ht: amountHT,
    vat_amount: vatAmount,
    amount_ttc: amountTTC,
    vat_rate: 20,
    currency: "EUR",
    document_type: partial.documentType ?? "Facture",
    purchase_order_number: null,
    period_covered: null,
    status: partial.status,
    confidence_score: partial.confidence ?? 0.95,
    comment: null,
    created_at: `2026-${monthStr}-16T09:00:00Z`,
    updated_at: `2026-${monthStr}-16T09:00:00Z`,
    allocations: partial.categoryId
      ? [
          {
            id: `${partial.id}-alloc-1`,
            invoice_id: partial.id,
            category_id: partial.categoryId,
            amount_ht: amountHT,
            vat_amount: vatAmount,
            comment: null,
          },
        ]
      : [],
  };
}

const seed: Invoice[] = [
  // Loyer — monthly rent, one invoice per month, all consistent.
  invoice({ id: "inv-001", supplier: "SCI Village Immo", categoryId: "cat-loyer", month: 1, amountHT: 4166.67, status: "accounted", invoiceNumber: "LOY-2026-01" }),
  invoice({ id: "inv-002", supplier: "SCI Village Immo", categoryId: "cat-loyer", month: 2, amountHT: 4166.67, status: "accounted", invoiceNumber: "LOY-2026-02" }),
  invoice({ id: "inv-003", supplier: "SCI Village Immo", categoryId: "cat-loyer", month: 3, amountHT: 4166.67, status: "accounted", invoiceNumber: "LOY-2026-03" }),
  invoice({ id: "inv-004", supplier: "SCI Village Immo", categoryId: "cat-loyer", month: 4, amountHT: 4166.67, status: "accounted", invoiceNumber: "LOY-2026-04" }),
  invoice({ id: "inv-005", supplier: "SCI Village Immo", categoryId: "cat-loyer", month: 5, amountHT: 4166.67, status: "accounted", invoiceNumber: "LOY-2026-05" }),
  invoice({ id: "inv-006", supplier: "SCI Village Immo", categoryId: "cat-loyer", month: 6, amountHT: 4166.67, status: "accounted", invoiceNumber: "LOY-2026-06" }),
  invoice({ id: "inv-007", supplier: "SCI Village Immo", categoryId: "cat-loyer", month: 7, amountHT: 4166.67, status: "validated", invoiceNumber: "LOY-2026-07" }),

  // Charges locatives.
  invoice({ id: "inv-010", supplier: "EDF Entreprises", categoryId: "cat-charges", month: 1, amountHT: 2200, status: "accounted", invoiceNumber: "EDF-11029" }),
  invoice({ id: "inv-011", supplier: "EDF Entreprises", categoryId: "cat-charges", month: 3, amountHT: 2600, status: "accounted", invoiceNumber: "EDF-11544" }),
  invoice({ id: "inv-012", supplier: "EDF Entreprises", categoryId: "cat-charges", month: 5, amountHT: 2900, status: "accounted", invoiceNumber: "EDF-12038" }),
  invoice({ id: "inv-013", supplier: "EDF Entreprises", categoryId: "cat-charges", month: 7, amountHT: 3100, status: "validated", invoiceNumber: "EDF-12511" }),
  invoice({ id: "inv-014", supplier: "Suez Eau France", categoryId: "cat-charges", month: 4, amountHT: 1400, status: "accounted", invoiceNumber: "SUEZ-4471" }),
  invoice({ id: "inv-015", supplier: "Orange Business", categoryId: "cat-charges", month: 2, amountHT: 1100, status: "accounted", invoiceNumber: "ORG-8842" }),
  // Deliberately inconsistent (HT + TVA ≠ TTC) — flagged "à vérifier", excluded from realized.
  invoice({ id: "inv-016", supplier: "Orange Business", categoryId: "cat-charges", month: 6, amountHT: 1100, vatAmount: 220, amountTTC: 1400, status: "to_review", invoiceNumber: "ORG-9015", description: "Écart HT+TVA≠TTC détecté à l'import" }),

  // Maintenance, entretien et réparation — over budget (red).
  invoice({ id: "inv-020", supplier: "Entreprise BTP Rénov", categoryId: "cat-maintenance", month: 3, amountHT: 2600, status: "accounted", invoiceNumber: "BTP-2026-118" }),
  invoice({ id: "inv-021", supplier: "Entreprise BTP Rénov", categoryId: "cat-maintenance", month: 6, amountHT: 2100, status: "accounted", invoiceNumber: "BTP-2026-204" }),
  invoice({ id: "inv-022", supplier: "Serrurerie Est", categoryId: "cat-maintenance", month: 5, amountHT: 900, status: "validated", invoiceNumber: "SERR-552" }),

  // Autres prestataires.
  invoice({ id: "inv-030", supplier: "Cabinet Fiduciaire Est", categoryId: "cat-prestataires", month: 4, amountHT: 2800, status: "accounted", invoiceNumber: "CFE-2026-04" }),
  invoice({ id: "inv-031", supplier: "Cabinet Fiduciaire Est", categoryId: "cat-prestataires", month: 7, amountHT: 2800, status: "validated", invoiceNumber: "CFE-2026-07" }),
  invoice({ id: "inv-032", supplier: "IT Solutions Alsace", categoryId: "cat-prestataires", month: 2, amountHT: 1800, status: "accounted", invoiceNumber: "ITS-3321", description: "Hébergement et maintenance informatique" }),
  invoice({ id: "inv-033", supplier: "Conseil RH Grand Est", categoryId: "cat-prestataires", month: 6, amountHT: 2400, status: "accounted", invoiceNumber: "RH-9012" }),

  // Animation, réception et communication — pushes past budget once forecast, red.
  invoice({ id: "inv-040", supplier: "Traiteur Alsace Réception", categoryId: "cat-animation", month: 3, amountHT: 2900, status: "accounted", invoiceNumber: "TAR-0301" }),
  invoice({ id: "inv-041", supplier: "Agence Com'Est", categoryId: "cat-animation", month: 2, amountHT: 4200, status: "accounted", invoiceNumber: "ACE-0214", description: "Campagne de communication printemps" }),
  invoice({ id: "inv-042", supplier: "Traiteur Alsace Réception", categoryId: "cat-animation", month: 6, amountHT: 3500, status: "accounted", invoiceNumber: "TAR-0602" }),
  invoice({ id: "inv-043", supplier: "Hôtel Le Village", categoryId: "cat-animation", month: 5, amountHT: 3800, status: "validated", invoiceNumber: "HLV-0512" }),
  invoice({ id: "inv-044", supplier: "Agence Com'Est", categoryId: "cat-animation", month: 1, amountHT: 3200, status: "accounted", invoiceNumber: "ACE-0107" }),
  invoice({ id: "inv-045", supplier: "Traiteur Alsace Réception", categoryId: "cat-animation", month: 7, amountHT: 4200, status: "validated", invoiceNumber: "TAR-0703" }),
  invoice({ id: "inv-046", supplier: "Séminaire annuel Vosges", categoryId: "cat-animation", month: 7, amountHT: 3000, status: "validated", invoiceNumber: "SEM-2026" }),
  // Duplicate of inv-044, uploaded twice by mistake — excluded from realized.
  invoice({ id: "inv-047", supplier: "Agence Com'Est", categoryId: "cat-animation", month: 1, amountHT: 3200, status: "duplicate", invoiceNumber: "ACE-0107", description: "Doublon détecté (même n° de facture, même montant)" }),
  // Inconsistent amounts, still to be checked.
  invoice({ id: "inv-048", supplier: "Fournisseur Inconnu SARL", categoryId: "cat-animation", month: 6, amountHT: 500, vatAmount: 100, amountTTC: 650, status: "to_review", description: "Écart HT+TVA≠TTC détecté à l'import" }),

  // Refacturation partielle salariale.
  invoice({ id: "inv-050", supplier: "Refacturation RH interne", categoryId: "cat-refacturation", month: 1, amountHT: 2750, status: "accounted", invoiceNumber: "REF-T1" }),
  invoice({ id: "inv-051", supplier: "Refacturation RH interne", categoryId: "cat-refacturation", month: 3, amountHT: 2750, status: "accounted", invoiceNumber: "REF-T2" }),
  invoice({ id: "inv-052", supplier: "Refacturation RH interne", categoryId: "cat-refacturation", month: 5, amountHT: 2750, status: "accounted", invoiceNumber: "REF-T3" }),
  invoice({ id: "inv-053", supplier: "Refacturation RH interne", categoryId: "cat-refacturation", month: 7, amountHT: 2750, status: "validated", invoiceNumber: "REF-T4" }),

  // Impôts et taxes — exactly at budget, red.
  invoice({ id: "inv-060", supplier: "Trésor Public — CFE", categoryId: "cat-impots", month: 3, amountHT: 7500, status: "accounted", invoiceNumber: "CFE-2026" }),

  // Excluded (non-accounting document) and pipeline-in-progress examples.
  invoice({ id: "inv-070", supplier: "CCI Alsace", categoryId: null, month: 2, amountHT: 150, status: "excluded", documentType: "Autre", description: "Carte d'adhérent — document non comptable" }),
  invoice({ id: "inv-080", supplier: "Nettoyage Pro Est", categoryId: "cat-maintenance", month: 7, amountHT: 450, status: "imported", confidence: 0.6, invoiceNumber: "NPE-771" }),
  invoice({ id: "inv-081", supplier: "TotalEnergies", categoryId: "cat-charges", month: 7, amountHT: 800, status: "processing", confidence: null }),
];

const state = getGlobalStore("invoices", () => ({
  invoices: seed.map((inv) => ({ ...inv, allocations: [...inv.allocations] })) as Invoice[],
  history: [] as InvoiceHistoryEntry[],
  nextId: 100,
}));

export function listFallbackInvoices(): Invoice[] {
  return state.invoices;
}

export function getFallbackInvoice(id: string): Invoice | null {
  return state.invoices.find((i) => i.id === id) ?? null;
}

export function getFallbackHistory(invoiceId: string): InvoiceHistoryEntry[] {
  return state.history.filter((h) => h.invoice_id === invoiceId).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function recordHistory(invoiceId: string, action: string, detail: string) {
  state.history.push({
    id: `hist-${state.history.length + 1}`,
    invoice_id: invoiceId,
    action,
    detail,
    actor: "Utilisateur démo",
    created_at: new Date().toISOString(),
  });
}

export function createFallbackInvoice(
  input: InvoiceInput,
  meta?: { documentId?: string; confidenceScore?: number }
): Invoice {
  const id = `inv-${state.nextId++}`;
  const now = new Date().toISOString();
  const newInvoice: Invoice = {
    id,
    fiscal_year_id: input.fiscal_year_id,
    document_id: meta?.documentId ?? null,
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
    confidence_score: meta?.confidenceScore ?? 1, // 1 = manually entered, fully certain
    comment: input.comment,
    created_at: now,
    updated_at: now,
    allocations: input.allocations.map((a, i) => ({
      id: `${id}-alloc-${i + 1}`,
      invoice_id: id,
      category_id: a.category_id,
      amount_ht: a.amount_ht,
      vat_amount: a.vat_amount,
      comment: null,
    })),
  };
  state.invoices = [newInvoice, ...state.invoices];
  recordHistory(id, "creation", `Facture créée manuellement (${newInvoice.supplier_name})`);
  return newInvoice;
}

export function updateFallbackInvoice(id: string, input: InvoiceInput): Invoice | null {
  const index = state.invoices.findIndex((i) => i.id === id);
  if (index === -1) return null;

  const existing = state.invoices[index];
  const updated: Invoice = {
    ...existing,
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
    allocations: input.allocations.map((a, i) => ({
      id: `${id}-alloc-${i + 1}`,
      invoice_id: id,
      category_id: a.category_id,
      amount_ht: a.amount_ht,
      vat_amount: a.vat_amount,
      comment: null,
    })),
  };
  state.invoices = [...state.invoices.slice(0, index), updated, ...state.invoices.slice(index + 1)];

  if (existing.status !== updated.status) {
    recordHistory(id, "statut", `Statut changé de "${existing.status}" à "${updated.status}"`);
  }
  recordHistory(id, "modification", "Informations de la facture corrigées");
  return updated;
}

export function deleteFallbackInvoice(id: string): boolean {
  const before = state.invoices.length;
  state.invoices = state.invoices.filter((i) => i.id !== id);
  return state.invoices.length < before;
}

export function bulkUpdateFallbackStatus(ids: string[], status: Invoice["status"]): number {
  let count = 0;
  state.invoices = state.invoices.map((inv) => {
    if (!ids.includes(inv.id)) return inv;
    count += 1;
    recordHistory(inv.id, "statut", `Statut changé en masse vers "${status}"`);
    return { ...inv, status, updated_at: new Date().toISOString() };
  });
  return count;
}
