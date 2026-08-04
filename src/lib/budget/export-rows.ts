import { INVOICE_STATUSES, EXCLUSION_REASON_LABELS } from "./types";
import type {
  BudgetCategory,
  CategorySynthesis,
  ExcludedDocument,
  Invoice,
} from "./types";
import type { PivotRow } from "./monthly-synthesis";

export type ExportTable = { headers: string[]; rows: (string | number)[][] };

const statusLabel = (status: string): string => INVOICE_STATUSES.find((s) => s.value === status)?.label ?? status;

export function buildFacturesTable(invoices: Invoice[], categories: BudgetCategory[]): ExportTable {
  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? "";

  return {
    headers: [
      "Date facture",
      "Mois comptable",
      "Fournisseur",
      "N° facture",
      "Libellé",
      "Catégorie(s)",
      "Montant HT",
      "TVA",
      "Montant TTC",
      "Type de document",
      "Statut",
      "Score de confiance",
      "Commentaire",
    ],
    rows: invoices.map((inv) => [
      inv.invoice_date ?? "",
      inv.accounting_month.slice(0, 7),
      inv.supplier_name,
      inv.invoice_number ?? "",
      inv.description ?? "",
      inv.allocations.map((a) => categoryName(a.category_id)).join(", "),
      inv.amount_ht,
      inv.vat_amount,
      inv.amount_ttc,
      inv.document_type ?? "",
      statusLabel(inv.status),
      inv.confidence_score ?? "",
      inv.comment ?? "",
    ]),
  };
}

export function buildBudgetSynthesisTable(rows: CategorySynthesis[]): ExportTable {
  const statusLabels = { green: "Respecté", orange: "À risque", red: "Dépassé", gray: "Non renseigné" };
  return {
    headers: [
      "Catégorie",
      "Budget annuel HT",
      "Réalisé HT",
      "TVA",
      "Réalisé TTC",
      "Budget restant HT",
      "% consommé",
      "Prévisionnel fin d'année",
      "Écart prévisionnel",
      "Statut",
    ],
    rows: rows.map((r) => [
      r.category.name,
      r.annualBudgetHT,
      r.realizedHT,
      r.vat,
      r.realizedTTC,
      r.remainingHT,
      r.percentConsumed ?? "",
      r.forecastHT,
      r.forecastVariance,
      statusLabels[r.status],
    ]),
  };
}

const MONTH_LABELS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

export function buildMonthlySynthesisTable(pivot: PivotRow[]): ExportTable {
  return {
    headers: ["Catégorie", ...MONTH_LABELS, "Total annuel"],
    rows: pivot.map((row) => [row.category.name, ...row.monthsHT, row.totalHT]),
  };
}

export function buildExcludedDocumentsTable(exclusions: ExcludedDocument[]): ExportTable {
  return {
    headers: ["Fournisseur", "Fichier", "Motif", "Décidé par", "Date de décision", "Commentaire", "Réintégré le"],
    rows: exclusions.map((e) => [
      e.supplier_name,
      e.document_file_name ?? "",
      EXCLUSION_REASON_LABELS[e.reason],
      e.decided_by,
      e.decided_at.slice(0, 10),
      e.comment ?? "",
      e.reintegrated_at?.slice(0, 10) ?? "",
    ]),
  };
}

/** Escapes a value for a single CSV field per RFC 4180. */
function csvField(value: string | number): string {
  const str = String(value);
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function tableToCsv(table: ExportTable): string {
  const lines = [table.headers, ...table.rows].map((row) => row.map(csvField).join(","));
  return lines.join("\r\n");
}
