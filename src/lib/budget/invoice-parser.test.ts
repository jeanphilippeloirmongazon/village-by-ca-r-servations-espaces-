import { describe, expect, it } from "vitest";
import { blendConfidence, decideImportStatus, parseInvoiceText } from "./invoice-parser";

describe("parseInvoiceText", () => {
  it("extracts a clean, well-formed French invoice", () => {
    const text = `Cabinet Fiduciaire Est
12 rue des Vosges, 67000 Strasbourg
Facture N° CFE-2026-04
Date : 15/04/2026

Prestation de conseil comptable
Total HT : 2 800,00 €
TVA (20%) : 560,00 €
Total TTC : 3 360,00 €`;

    const parsed = parseInvoiceText(text);

    expect(parsed.supplierName.value).toBe("Cabinet Fiduciaire Est");
    expect(parsed.invoiceNumber.value).toBe("CFE-2026-04");
    expect(parsed.invoiceDate.value).toBe("2026-04-15");
    expect(parsed.amountHT.value).toBe(2800);
    expect(parsed.vatAmount.value).toBe(560);
    expect(parsed.amountTTC.value).toBe(3360);
    expect(parsed.vatRate.value).toBe(20);
    expect(parsed.currency.value).toBe("EUR");
    expect(parsed.overallConfidence).toBeGreaterThan(0.6);
  });

  it("handles thousands separators (space and non-breaking space)", () => {
    const text = `SCI Village Immo\nTotal HT : 1 234,50 €\nTotal TTC : 1 481,40 €`;
    const parsed = parseInvoiceText(text);
    expect(parsed.amountHT.value).toBe(1234.5);
    expect(parsed.amountTTC.value).toBe(1481.4);
  });

  it("handles 4+ digit amounts with no thousands separator at all", () => {
    const text = `Nettoyage Pro Alsace\nTotal HT : 890,00 EUR\nTVA 20% : 178,00 EUR\nTotal TTC : 1068,00 EUR`;
    const parsed = parseInvoiceText(text);
    expect(parsed.amountHT.value).toBe(890);
    expect(parsed.vatAmount.value).toBe(178);
    expect(parsed.amountTTC.value).toBe(1068);
  });

  it("ignores the pdf-parse page marker when guessing the supplier name", () => {
    const text = `-- 1 of 1 --\nEDF Entreprises\nTotal HT : 2 200,00 €`;
    const parsed = parseInvoiceText(text);
    expect(parsed.supplierName.value).toBe("EDF Entreprises");
  });

  it("returns null with zero confidence for amounts that aren't present", () => {
    const text = `Attestation d'assurance\nValable jusqu'au 31/12/2026`;
    const parsed = parseInvoiceText(text);
    expect(parsed.amountHT.value).toBeNull();
    expect(parsed.amountHT.confidence).toBe(0);
    expect(parsed.amountTTC.value).toBeNull();
  });

  it("caps overall confidence low when core fields are missing", () => {
    const text = `Document illisible sans structure claire`;
    const parsed = parseInvoiceText(text);
    expect(parsed.overallConfidence).toBeLessThan(0.3);
  });

  it("defaults currency to EUR at low confidence when no symbol is present", () => {
    const text = `Total HT : 100,00\nTotal TTC : 120,00`;
    const parsed = parseInvoiceText(text);
    expect(parsed.currency.value).toBe("EUR");
    expect(parsed.currency.confidence).toBeLessThan(0.5);
  });

  it("detects a foreign currency symbol", () => {
    const text = `Total HT : 100.00\nTotal TTC : $120.00`;
    const parsed = parseInvoiceText(text);
    expect(parsed.currency.value).toBe("USD");
  });
});

describe("blendConfidence", () => {
  it("returns the parser confidence unchanged when there is no OCR signal", () => {
    expect(blendConfidence(0.8, null)).toBe(0.8);
  });

  it("averages parser and OCR confidence", () => {
    expect(blendConfidence(0.8, 0.4)).toBe(0.6);
  });

  it("pulls a high parser confidence down when OCR itself was unsure", () => {
    // A regex can match cleanly on OCR-misread text and still look confident —
    // a low OCR confidence should visibly drag the blended score down.
    expect(blendConfidence(0.9, 0.1)).toBe(0.5);
  });
});

describe("decideImportStatus", () => {
  it("imports when consistent, confident, and no core fields are missing", () => {
    expect(decideImportStatus({ consistent: true, missingCoreFields: false, confidence: 0.8 })).toBe("imported");
  });

  it("flags for review when amounts are inconsistent, regardless of confidence", () => {
    expect(decideImportStatus({ consistent: false, missingCoreFields: false, confidence: 0.95 })).toBe("to_review");
  });

  it("flags for review when confidence is below the threshold", () => {
    expect(decideImportStatus({ consistent: true, missingCoreFields: false, confidence: 0.59 })).toBe("to_review");
  });

  it("flags for review when a core amount field is missing", () => {
    expect(decideImportStatus({ consistent: true, missingCoreFields: true, confidence: 0.9 })).toBe("to_review");
  });
});
