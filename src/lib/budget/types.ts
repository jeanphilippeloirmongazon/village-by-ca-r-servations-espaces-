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

// ---------------------------------------------------------------------------
// Duplicate detection & excluded documents (module 7).
// ---------------------------------------------------------------------------

// Recalibrated from an initial 0.85 after real-world testing: the invoice
// number signal alone is worth 0.25 and requires clean regex extraction,
// which routinely fails on ordinary invoices (e.g. "Facture N: 123" instead
// of "Facture N° 123") — with 0.85, two textually near-identical invoices
// missing only a parsed invoice number were never flagged. 0.65 still keeps
// any single signal, or two weak ones, well short of the bar. See
// docs/budget-tracking §14.
/** Combined weighted similarity score at/above which two invoices are flagged as probable duplicates. */
export const DUPLICATE_SCORE_THRESHOLD = 0.65;

// Supplier and invoice number are scored as two independent signals rather
// than one combined "both or nothing" signal — heuristic extraction (regex
// parsing, OCR) fails to find an invoice number far more often than it fails
// to find a supplier name, so requiring both would silently miss genuine
// duplicates whenever only the number is missing. See docs/budget-tracking §14.
export type DuplicateSignal = "supplier_match" | "invoice_number_match" | "amount_ttc" | "date_proximity" | "file_name" | "text_similarity";

export const DUPLICATE_SIGNAL_LABELS: Record<DuplicateSignal, string> = {
  supplier_match: "Fournisseur identique",
  invoice_number_match: "N° de facture identique",
  amount_ttc: "Montant TTC identique",
  date_proximity: "Date à ±3 jours",
  file_name: "Nom de fichier similaire",
  text_similarity: "Texte source similaire",
};

export type DuplicateCandidateStatus = "pending" | "confirmed" | "rejected";

export type DuplicateCandidateInvoiceSummary = {
  id: string;
  supplier_name: string;
  invoice_number: string | null;
  invoice_date: string | null;
  amount_ttc: number;
  status: InvoiceStatus;
  document_file_name: string | null;
};

export type DuplicateCandidate = {
  id: string;
  invoice_a: DuplicateCandidateInvoiceSummary;
  invoice_b: DuplicateCandidateInvoiceSummary;
  similarity_score: number;
  matched_signals: DuplicateSignal[];
  status: DuplicateCandidateStatus;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
};

export const EXCLUSION_REASONS = [
  "duplicate",
  "not_accounting",
  "certificate",
  "membership_card",
  "agreement",
  "booking_confirmation",
  "cash_movement",
  "currency_not_converted",
  "unreadable",
  "other",
] as const;
export type ExclusionReason = (typeof EXCLUSION_REASONS)[number];

export const EXCLUSION_REASON_LABELS: Record<ExclusionReason, string> = {
  duplicate: "Doublon",
  not_accounting: "Document non comptable",
  certificate: "Attestation",
  membership_card: "Carte d'adhérent",
  agreement: "Convention",
  booking_confirmation: "Confirmation de réservation",
  cash_movement: "Mouvement de trésorerie",
  currency_not_converted: "Devise non convertie",
  unreadable: "Fichier illisible",
  other: "Autre",
};

export type ExcludedDocument = {
  id: string;
  invoice_id: string;
  supplier_name: string;
  document_file_name: string | null;
  reason: ExclusionReason;
  linked_invoice_id: string | null;
  decided_by: string;
  decided_at: string;
  comment: string | null;
  reintegrated_at: string | null;
  reintegrated_by: string | null;
};
