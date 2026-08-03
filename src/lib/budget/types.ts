export type BudgetCategory = {
  id: string;
  organization_id: string;
  code: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
};

export type Budget = {
  id: string;
  category_id: string;
  fiscal_year_id: string;
  annual_amount_ht: number;
  monthly_amount_ht: number | null;
};

export type ForecastMethod = "linear" | "last_3_months" | "manual";

export type BudgetStatus = "green" | "orange" | "red" | "gray";

/** One row of the budget-vs-actual synthesis table, fully computed. */
export type CategorySynthesis = {
  category: BudgetCategory;
  annualBudgetHT: number;
  realizedHT: number;
  vat: number;
  realizedTTC: number;
  remainingHT: number;
  percentConsumed: number | null; // null when budget = 0 (gray)
  forecastHT: number;
  forecastVariance: number;
  status: BudgetStatus;
};

export type DashboardTotals = {
  annualBudgetHT: number;
  realizedHT: number;
  vat: number;
  realizedTTC: number;
  remainingHT: number;
  percentConsumed: number | null;
  countGreen: number;
  countOrange: number;
  countRed: number;
  countToReview: number;
};

export type MonthlyRealized = {
  month: number; // 1-12
  categoryId: string;
  amountHT: number;
  vat: number;
};

export type TopExpense = {
  invoiceId: string;
  supplierName: string;
  categoryName: string;
  date: string;
  amountTTC: number;
};

// ---------------------------------------------------------------------------
// Invoices (module 2 — manual CRUD; the PDF/OCR pipeline lands in a later
// module and will create these same records automatically).
// ---------------------------------------------------------------------------

export type InvoiceStatus =
  | "imported"
  | "processing"
  | "to_review"
  | "validated"
  | "accounted"
  | "rejected"
  | "duplicate"
  | "excluded";

export const INVOICE_STATUSES: { value: InvoiceStatus; label: string }[] = [
  { value: "imported", label: "Importé" },
  { value: "processing", label: "En cours d'analyse" },
  { value: "to_review", label: "À vérifier" },
  { value: "validated", label: "Validé" },
  { value: "accounted", label: "Comptabilisé" },
  { value: "rejected", label: "Rejeté" },
  { value: "duplicate", label: "Doublon" },
  { value: "excluded", label: "Exclu" },
];

export const DOCUMENT_TYPES = ["Facture", "Avoir", "Ticket", "Attestation", "Autre"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/** Statuses whose amounts count in the realized budget (section 4 of the CDC). */
export const REALIZED_STATUSES: InvoiceStatus[] = ["validated", "accounted"];

export type InvoiceAllocation = {
  id: string;
  invoice_id: string;
  category_id: string;
  amount_ht: number;
  vat_amount: number;
  comment: string | null;
};

export type Invoice = {
  id: string;
  fiscal_year_id: string;
  document_id: string | null;
  supplier_name: string;
  invoice_number: string | null;
  document_date: string | null; // ISO date
  invoice_date: string | null; // ISO date
  accounting_month: string; // ISO date, first day of the accounting month
  description: string | null;
  amount_ht: number;
  vat_amount: number;
  amount_ttc: number;
  vat_rate: number | null;
  currency: string;
  document_type: string | null;
  purchase_order_number: string | null;
  period_covered: string | null;
  status: InvoiceStatus;
  confidence_score: number | null;
  comment: string | null;
  created_at: string;
  updated_at: string;
  allocations: InvoiceAllocation[];
};

export type InvoiceHistoryEntry = {
  id: string;
  invoice_id: string;
  action: string;
  detail: string;
  actor: string;
  created_at: string;
};

export type InvoiceAllocationInput = {
  category_id: string;
  amount_ht: number;
  vat_amount: number;
};

export type InvoiceInput = {
  fiscal_year_id: string;
  supplier_name: string;
  invoice_number: string | null;
  document_date: string | null;
  invoice_date: string | null;
  accounting_month: string;
  description: string | null;
  amount_ht: number;
  vat_amount: number;
  amount_ttc: number;
  vat_rate: number | null;
  currency: string;
  document_type: string | null;
  purchase_order_number: string | null;
  period_covered: string | null;
  status: InvoiceStatus;
  comment: string | null;
  allocations: InvoiceAllocationInput[];
};

export type InvoiceFilters = {
  year?: number;
  month?: number; // 1-12, matches accounting_month
  categoryId?: string;
  status?: InvoiceStatus;
  supplier?: string; // free-text search
  documentType?: string;
  search?: string; // matches supplier, invoice_number, description
};

export type MonthRow = {
  month: number;
  amountHT: number;
  vat: number;
  amountTTC: number;
  cumulativeHT: number;
  budgetMonthlyHT: number;
  monthlyVarianceHT: number;
  cumulativeVarianceHT: number;
};

export type CategoryMonthlySynthesis = {
  category: BudgetCategory;
  months: MonthRow[];
  totalHT: number;
  totalVat: number;
  totalTTC: number;
  totalBudgetHT: number;
  totalVarianceHT: number;
};

// ---------------------------------------------------------------------------
// Documents (module 3 — PDF upload, native-text extraction and parsing).
// ---------------------------------------------------------------------------

export type DocumentStatus =
  | "pending"
  | "processing"
  | "imported"
  | "to_review"
  | "duplicate"
  | "error";

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  pending: "En attente",
  processing: "En cours d'analyse",
  imported: "Importé",
  to_review: "À vérifier",
  duplicate: "Doublon",
  error: "Erreur",
};

export type DocumentRecord = {
  id: string;
  file_name: string;
  file_hash: string;
  file_size_bytes: number;
  status: DocumentStatus;
  ocr_used: boolean;
  raw_text: string | null;
  error_message: string | null;
  uploaded_at: string;
  processed_at: string | null;
  invoice_id: string | null;
  duplicate_of_document_id: string | null;
};

export type ImportResult = {
  documentId: string;
  fileName: string;
  status: DocumentStatus;
  message: string;
  invoiceId: string | null;
  confidenceScore: number | null;
};
