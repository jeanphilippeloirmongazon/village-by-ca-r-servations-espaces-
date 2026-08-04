import { DUPLICATE_SCORE_THRESHOLD } from "./types";
import type { DuplicateSignal } from "./types";

export { DUPLICATE_SCORE_THRESHOLD };

export type ComparableInvoice = {
  supplier_name: string;
  invoice_number: string | null;
  invoice_date: string | null; // ISO date
  amount_ttc: number;
  document_file_name: string | null;
  raw_text: string | null;
};

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // strip accents
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/** Classic edit-distance dynamic program — fine for short strings (names, filenames). */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let previousRow = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const currentRow = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      currentRow.push(Math.min(previousRow[j] + 1, currentRow[j - 1] + 1, previousRow[j - 1] + cost));
    }
    previousRow = currentRow;
  }
  return previousRow[n];
}

/** 1 - normalized edit distance, so identical strings score 1 and completely different ones score ~0. */
export function levenshteinSimilarity(a: string, b: string): number {
  const na = normalize(a);
  const nb = normalize(b);
  const maxLen = Math.max(na.length, nb.length);
  if (maxLen === 0) return 1;
  return 1 - levenshteinDistance(na, nb) / maxLen;
}

function trigramShingles(text: string): Set<string> {
  const normalized = normalize(text);
  const shingles = new Set<string>();
  for (let i = 0; i <= normalized.length - 3; i++) {
    shingles.add(normalized.slice(i, i + 3));
  }
  return shingles;
}

/** Jaccard similarity (intersection / union) over character trigrams — tolerant to OCR noise and small edits. */
export function jaccardTrigramSimilarity(a: string, b: string): number {
  const shinglesA = trigramShingles(a);
  const shinglesB = trigramShingles(b);
  if (shinglesA.size === 0 && shinglesB.size === 0) return 1;
  if (shinglesA.size === 0 || shinglesB.size === 0) return 0;

  let intersection = 0;
  for (const shingle of shinglesA) {
    if (shinglesB.has(shingle)) intersection += 1;
  }
  const union = shinglesA.size + shinglesB.size - intersection;
  return intersection / union;
}

/** Absolute day gap between two ISO dates, or null if either is missing/invalid. */
export function daysBetweenDates(a: string | null, b: string | null): number | null {
  if (!a || !b) return null;
  const dateA = new Date(a);
  const dateB = new Date(b);
  if (Number.isNaN(dateA.getTime()) || Number.isNaN(dateB.getTime())) return null;
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  return Math.round(Math.abs(dateA.getTime() - dateB.getTime()) / MS_PER_DAY);
}

const WEIGHTS: Record<DuplicateSignal, number> = {
  supplier_match: 0.15,
  invoice_number_match: 0.25,
  amount_ttc: 0.2,
  date_proximity: 0.15,
  file_name: 0.1,
  text_similarity: 0.15,
};

const FILE_NAME_MATCH_FLOOR = 0.8;
const TEXT_MATCH_FLOOR = 0.5;
const DATE_PROXIMITY_DAYS = 3;
const AMOUNT_TOLERANCE = 0.01;

export type DuplicateScoreResult = {
  score: number;
  matchedSignals: DuplicateSignal[];
};

/**
 * Weighted combination of section 8's signals (see docs/budget-tracking).
 * A hash-identical file is a certain duplicate handled separately, before
 * this function ever runs — this covers the *fuzzy* case: two different
 * files that are probably the same invoice.
 */
export function computeDuplicateScore(a: ComparableInvoice, b: ComparableInvoice): DuplicateScoreResult {
  const matchedSignals: DuplicateSignal[] = [];
  let score = 0;

  const supplierMatch = normalize(a.supplier_name) === normalize(b.supplier_name) && a.supplier_name.trim() !== "";
  if (supplierMatch) {
    score += WEIGHTS.supplier_match;
    matchedSignals.push("supplier_match");
  }

  const invoiceNumberMatch =
    !!a.invoice_number && !!b.invoice_number && normalize(a.invoice_number) === normalize(b.invoice_number);
  if (invoiceNumberMatch) {
    score += WEIGHTS.invoice_number_match;
    matchedSignals.push("invoice_number_match");
  }

  if (Math.abs(a.amount_ttc - b.amount_ttc) <= AMOUNT_TOLERANCE) {
    score += WEIGHTS.amount_ttc;
    matchedSignals.push("amount_ttc");
  }

  const dayGap = daysBetweenDates(a.invoice_date, b.invoice_date);
  if (dayGap !== null && dayGap <= DATE_PROXIMITY_DAYS) {
    score += WEIGHTS.date_proximity;
    matchedSignals.push("date_proximity");
  }

  if (a.document_file_name && b.document_file_name) {
    const fileNameSimilarity = levenshteinSimilarity(a.document_file_name, b.document_file_name);
    if (fileNameSimilarity >= FILE_NAME_MATCH_FLOOR) {
      score += WEIGHTS.file_name * fileNameSimilarity;
      matchedSignals.push("file_name");
    }
  }

  if (a.raw_text && b.raw_text) {
    const textSimilarity = jaccardTrigramSimilarity(a.raw_text, b.raw_text);
    if (textSimilarity >= TEXT_MATCH_FLOOR) {
      score += WEIGHTS.text_similarity * textSimilarity;
      matchedSignals.push("text_similarity");
    }
  }

  return { score: Math.round(score * 1000) / 1000, matchedSignals };
}

export function isProbableDuplicate(result: DuplicateScoreResult): boolean {
  return result.score >= DUPLICATE_SCORE_THRESHOLD;
}
