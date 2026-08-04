import { describe, expect, it } from "vitest";
import {
  computeDuplicateScore,
  daysBetweenDates,
  isProbableDuplicate,
  jaccardTrigramSimilarity,
  levenshteinSimilarity,
} from "./duplicate-detection";
import type { ComparableInvoice } from "./duplicate-detection";

function invoice(overrides: Partial<ComparableInvoice>): ComparableInvoice {
  return {
    supplier_name: "EDF Entreprises",
    invoice_number: "EDF-12511",
    invoice_date: "2026-07-15",
    amount_ttc: 3720,
    document_file_name: "facture-edf-juillet.pdf",
    raw_text: "EDF Entreprises\nFacture EDF-12511\nTotal TTC : 3720,00 EUR",
    ...overrides,
  };
}

describe("levenshteinSimilarity", () => {
  it("is 1 for identical strings", () => {
    expect(levenshteinSimilarity("facture.pdf", "facture.pdf")).toBe(1);
  });

  it("is high for near-identical filenames", () => {
    expect(levenshteinSimilarity("facture-edf-01.pdf", "facture-edf-01 (1).pdf")).toBeGreaterThan(0.8);
  });

  it("is low for unrelated strings", () => {
    expect(levenshteinSimilarity("facture-edf.pdf", "releve-bancaire.pdf")).toBeLessThan(0.5);
  });
});

describe("jaccardTrigramSimilarity", () => {
  it("is 1 for identical text", () => {
    const text = "Total HT : 890,00 EUR";
    expect(jaccardTrigramSimilarity(text, text)).toBe(1);
  });

  it("stays well above unrelated-text levels for a couple of OCR misreads", () => {
    const a = "Total HT : 890,00 EUR";
    const b = "Total HT : 89O,OO EUR"; // zeros misread as letter O
    expect(jaccardTrigramSimilarity(a, b)).toBeGreaterThan(0.4);
  });

  it("is low for unrelated text", () => {
    expect(jaccardTrigramSimilarity("Facture EDF électricité", "Attestation carte adhérent CCI")).toBeLessThan(0.3);
  });
});

describe("daysBetweenDates", () => {
  it("computes the absolute day gap", () => {
    expect(daysBetweenDates("2026-07-01", "2026-07-04")).toBe(3);
    expect(daysBetweenDates("2026-07-04", "2026-07-01")).toBe(3);
  });

  it("returns null when a date is missing", () => {
    expect(daysBetweenDates(null, "2026-07-01")).toBeNull();
  });
});

describe("computeDuplicateScore", () => {
  it("scores a near-identical invoice above the threshold", () => {
    const a = invoice({});
    const b = invoice({ document_file_name: "facture-edf-juillet (1).pdf" });
    const result = computeDuplicateScore(a, b);
    expect(isProbableDuplicate(result)).toBe(true);
    expect(result.matchedSignals).toContain("supplier_match");
    expect(result.matchedSignals).toContain("invoice_number_match");
    expect(result.matchedSignals).toContain("amount_ttc");
    expect(result.matchedSignals).toContain("date_proximity");
  });

  it("does not flag genuinely different invoices from the same supplier", () => {
    const a = invoice({});
    const b = invoice({
      invoice_number: "EDF-99999",
      invoice_date: "2026-03-01",
      amount_ttc: 150,
      document_file_name: "autre-facture.pdf",
      raw_text: "Facture différente sans rapport",
    });
    const result = computeDuplicateScore(a, b);
    expect(isProbableDuplicate(result)).toBe(false);
  });

  it("still flags a likely duplicate when the invoice number is missing but other signals align", () => {
    const a = invoice({ invoice_number: null, raw_text: "EDF Entreprises facture electricite juillet total ttc 3720" });
    const b = invoice({ invoice_number: null, document_file_name: "facture-edf-juillet-bis.pdf", raw_text: "EDF Entreprises facture electricite juillet total ttc 3720" });
    const result = computeDuplicateScore(a, b);
    // supplier + amount + date + text similarity alone should clear the bar
    // even without a parsed invoice number (a common real-world case — see
    // docs/budget-tracking §14 for why the threshold was recalibrated).
    expect(isProbableDuplicate(result)).toBe(true);
    expect(result.matchedSignals).not.toContain("invoice_number_match");
    expect(result.matchedSignals).toContain("supplier_match");
  });

  it("does not flag a supplier+invoice-number match alone as sufficient", () => {
    // Same supplier and invoice number, but a very different amount, date,
    // and file — two corroborating signals shouldn't be enough by themselves.
    const a = invoice({});
    const b = invoice({ amount_ttc: 42, invoice_date: "2025-01-01", document_file_name: "sans-rapport.pdf", raw_text: "Contenu totalement différent" });
    const result = computeDuplicateScore(a, b);
    expect(isProbableDuplicate(result)).toBe(false);
  });

  it("does not match amount_ttc when amounts differ beyond tolerance", () => {
    const a = invoice({});
    const b = invoice({ amount_ttc: 3721.5 });
    const result = computeDuplicateScore(a, b);
    expect(result.matchedSignals).not.toContain("amount_ttc");
  });
});
