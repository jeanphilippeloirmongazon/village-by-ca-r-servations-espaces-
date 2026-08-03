/**
 * Best-effort heuristic extraction of invoice fields from the raw text of a
 * native-text (non-scanned) PDF. This is regex-based, not a trained
 * invoice-parsing model — it works reasonably on clean, standard French
 * invoice layouts and degrades on unusual ones. Every field carries a
 * confidence score; nothing here is ever presented as certain. A document
 * whose text comes back empty or too short (a scanned PDF with no text
 * layer) is not parsed at all — see docs/budget-tracking, module 5 (OCR).
 */

export type ParsedField<T> = { value: T | null; confidence: number };

export type ParsedInvoiceFields = {
  supplierName: ParsedField<string>;
  invoiceNumber: ParsedField<string>;
  invoiceDate: ParsedField<string>; // ISO yyyy-mm-dd
  amountHT: ParsedField<number>;
  vatAmount: ParsedField<number>;
  amountTTC: ParsedField<number>;
  vatRate: ParsedField<number>;
  currency: ParsedField<string>;
  /** Average confidence across the core fields (HT, TVA, TTC, date, fournisseur). */
  overallConfidence: number;
};

// Leading run is `\d+` (not `\d{1,3}`) so "1068,00" parses whole — French
// invoices don't always group thousands with a separator space.
const AMOUNT_RE = /(-?\d+(?:[   ]\d{3})*(?:[.,]\d{2})?)\s*(?:€|eur\b)?/i;
const DATE_RE = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/;
const PAGE_MARKER_RE = /^--\s*\d+\s*of\s*\d+\s*--$/i;

function parseFrenchAmount(raw: string): number | null {
  const cleaned = raw.replace(/[   ]/g, "").replace(",", ".");
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
}

function findAmountOnLine(line: string): number | null {
  const matches = [...line.matchAll(new RegExp(AMOUNT_RE, "gi"))];
  if (matches.length === 0) return null;
  // The amount usually follows the label — take the last match on the line.
  const last = matches[matches.length - 1][1];
  return parseFrenchAmount(last);
}

function findAmount(lines: string[], keywords: RegExp): ParsedField<number> {
  for (const line of lines) {
    if (keywords.test(line)) {
      const amount = findAmountOnLine(line);
      if (amount !== null) return { value: amount, confidence: 0.85 };
    }
  }
  return { value: null, confidence: 0 };
}

function findVatRate(lines: string[]): ParsedField<number> {
  for (const line of lines) {
    if (/tva/i.test(line)) {
      const match = line.match(/(\d{1,2}(?:[.,]\d)?)\s*%/);
      if (match) {
        return { value: Number.parseFloat(match[1].replace(",", ".")), confidence: 0.8 };
      }
    }
  }
  return { value: null, confidence: 0 };
}

function findInvoiceNumber(lines: string[]): ParsedField<string> {
  const re = /(?:facture|invoice|réf\.?|ref\.?)\s*(?:n°|no\.?|num[ée]ro|number)?\s*[:°#]?\s*([A-Z0-9][A-Z0-9\-/]{2,24})/i;
  for (const line of lines) {
    const match = line.match(re);
    if (match && !/^(?:HT|TTC|TVA)$/i.test(match[1])) {
      return { value: match[1].toUpperCase(), confidence: 0.7 };
    }
  }
  return { value: null, confidence: 0 };
}

function findDate(lines: string[]): ParsedField<string> {
  for (const line of lines) {
    const match = line.match(DATE_RE);
    if (match) {
      const [, day, month, yearRaw] = match;
      const year = yearRaw.length === 2 ? `20${yearRaw}` : yearRaw;
      const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
      if (!Number.isNaN(new Date(iso).getTime())) {
        return { value: iso, confidence: 0.6 };
      }
    }
  }
  return { value: null, confidence: 0 };
}

function findSupplierName(lines: string[]): ParsedField<string> {
  const labelRe = /^(facture|invoice|total|sous-total|tva|montant|date|r[ée]f|n°|adresse|siret|siren|tel|téléphone|email)\b/i;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length < 3 || trimmed.length > 80) continue;
    if (PAGE_MARKER_RE.test(trimmed)) continue;
    if (labelRe.test(trimmed)) continue;
    if (DATE_RE.test(trimmed) || AMOUNT_RE.test(trimmed)) continue;
    return { value: trimmed, confidence: 0.4 };
  }
  return { value: null, confidence: 0 };
}

function findCurrency(text: string): ParsedField<string> {
  if (/\$|USD/i.test(text)) return { value: "USD", confidence: 0.6 };
  if (/£|GBP/i.test(text)) return { value: "GBP", confidence: 0.6 };
  if (/€|EUR/i.test(text)) return { value: "EUR", confidence: 0.9 };
  return { value: "EUR", confidence: 0.3 }; // default assumption, low confidence
}

export function parseInvoiceText(rawText: string): ParsedInvoiceFields {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !PAGE_MARKER_RE.test(l));

  const amountHT = findAmount(lines, /\b(?:total\s+ht|montant\s+ht|sous-total\s+ht|ht\b)/i);
  const amountTTC = findAmount(lines, /\b(?:total\s+ttc|montant\s+ttc|net\s+[àa]\s+payer|ttc\b)/i);
  const vatAmount = findAmount(lines, /\btva\b/i);
  const vatRate = findVatRate(lines);
  const invoiceNumber = findInvoiceNumber(lines);
  const invoiceDate = findDate(lines);
  const supplierName = findSupplierName(lines);
  const currency = findCurrency(rawText);

  const coreFields = [amountHT, amountTTC, vatAmount, invoiceDate, supplierName];
  const overallConfidence =
    Math.round((coreFields.reduce((acc, f) => acc + f.confidence, 0) / coreFields.length) * 100) / 100;

  return {
    supplierName,
    invoiceNumber,
    invoiceDate,
    amountHT,
    vatAmount,
    amountTTC,
    vatRate,
    currency,
    overallConfidence,
  };
}

/**
 * Blends the regex parser's confidence with the OCR engine's own recognition
 * confidence, when the text came from a scanned page. These are independent
 * signals: a misread character (e.g. "1" as "l") can look perfectly
 * well-formed to the regex parser while Tesseract itself was unsure of it.
 */
export function blendConfidence(parserConfidence: number, ocrConfidence: number | null): number {
  if (ocrConfidence === null) return parserConfidence;
  return Math.round(((parserConfidence + ocrConfidence) / 2) * 100) / 100;
}

/** Below this, an extracted invoice is flagged "à vérifier" instead of "imported" (section 4). */
export const IMPORT_CONFIDENCE_THRESHOLD = 0.6;

/**
 * Decides whether an extracted invoice can be marked "imported" outright, or
 * must be flagged "à vérifier" — never both consistent-looking and silently
 * trusted at the same time. See docs/budget-tracking, section 4.
 */
export function decideImportStatus(params: {
  consistent: boolean;
  missingCoreFields: boolean;
  confidence: number;
}): "imported" | "to_review" {
  const confident = params.confidence >= IMPORT_CONFIDENCE_THRESHOLD;
  return params.consistent && confident && !params.missingCoreFields ? "imported" : "to_review";
}
