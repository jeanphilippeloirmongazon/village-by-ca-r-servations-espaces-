import { describe, expect, it } from "vitest";
import {
  buildBudgetSynthesisTable,
  buildExcludedDocumentsTable,
  buildFacturesTable,
  buildMonthlySynthesisTable,
  tableToCsv,
} from "./export-rows";
import type { BudgetCategory, CategorySynthesis, ExcludedDocument, Invoice } from "./types";
import type { PivotRow } from "./monthly-synthesis";

const category: BudgetCategory = {
  id: "cat-1",
  organization_id: "org-1",
  code: "loyer",
  name: "Loyer",
  sort_order: 1,
  is_active: true,
  created_at: "2026-01-01T00:00:00Z",
};

function makeInvoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: "inv-1",
    fiscal_year_id: "fy-2026",
    document_id: null,
    supplier_name: "SCI Village Immo",
    invoice_number: "LOY-2026-01",
    document_date: "2026-01-15",
    invoice_date: "2026-01-15",
    accounting_month: "2026-01-01",
    description: "Loyer janvier",
    amount_ht: 4166.67,
    vat_amount: 833.33,
    amount_ttc: 5000,
    vat_rate: 20,
    currency: "EUR",
    document_type: "Facture",
    purchase_order_number: null,
    period_covered: null,
    status: "accounted",
    confidence_score: 1,
    comment: null,
    created_at: "2026-01-16T09:00:00Z",
    updated_at: "2026-01-16T09:00:00Z",
    allocations: [
      { id: "a1", invoice_id: "inv-1", category_id: "cat-1", amount_ht: 4166.67, vat_amount: 833.33, comment: null },
    ],
    ...overrides,
  };
}

describe("buildFacturesTable", () => {
  it("maps invoice fields and resolves category names", () => {
    const table = buildFacturesTable([makeInvoice()], [category]);
    expect(table.headers).toContain("Fournisseur");
    expect(table.rows).toHaveLength(1);
    const row = table.rows[0];
    expect(row[2]).toBe("SCI Village Immo");
    expect(row[5]).toBe("Loyer");
    expect(row[6]).toBe(4166.67);
    expect(row[10]).toBe("Comptabilisé");
  });

  it("joins multiple category allocations with a comma", () => {
    const other: BudgetCategory = { ...category, id: "cat-2", name: "Charges locatives" };
    const invoice = makeInvoice({
      allocations: [
        { id: "a1", invoice_id: "inv-1", category_id: "cat-1", amount_ht: 2000, vat_amount: 400, comment: null },
        { id: "a2", invoice_id: "inv-1", category_id: "cat-2", amount_ht: 2166.67, vat_amount: 433.33, comment: null },
      ],
    });
    const table = buildFacturesTable([invoice], [category, other]);
    expect(table.rows[0][5]).toBe("Loyer, Charges locatives");
  });
});

describe("buildBudgetSynthesisTable", () => {
  it("translates status codes to French labels", () => {
    const row: CategorySynthesis = {
      category,
      annualBudgetHT: 50000,
      realizedHT: 25000,
      vat: 5000,
      realizedTTC: 30000,
      remainingHT: 25000,
      percentConsumed: 50,
      forecastHT: 50000,
      forecastVariance: 0,
      status: "green",
    };
    const table = buildBudgetSynthesisTable([row]);
    expect(table.rows[0][table.headers.indexOf("Statut")]).toBe("Respecté");
  });
});

describe("buildMonthlySynthesisTable", () => {
  it("spreads 12 months plus a total column", () => {
    const pivot: PivotRow[] = [{ category, monthsHT: Array.from({ length: 12 }, (_, i) => i * 10), totalHT: 660 }];
    const table = buildMonthlySynthesisTable(pivot);
    expect(table.headers).toHaveLength(14); // catégorie + 12 mois + total
    expect(table.rows[0]).toHaveLength(14);
    expect(table.rows[0][13]).toBe(660);
  });
});

describe("buildExcludedDocumentsTable", () => {
  it("translates the exclusion reason to French", () => {
    const exclusion: ExcludedDocument = {
      id: "excl-1",
      invoice_id: "inv-1",
      supplier_name: "CCI Alsace",
      document_file_name: "carte.pdf",
      reason: "membership_card",
      linked_invoice_id: null,
      decided_by: "Utilisateur démo",
      decided_at: "2026-02-15T10:00:00Z",
      comment: null,
      reintegrated_at: null,
      reintegrated_by: null,
    };
    const table = buildExcludedDocumentsTable([exclusion]);
    expect(table.rows[0][table.headers.indexOf("Motif")]).toBe("Carte d'adhérent");
  });
});

describe("tableToCsv", () => {
  it("joins headers and rows with CRLF", () => {
    const csv = tableToCsv({ headers: ["A", "B"], rows: [[1, 2]] });
    expect(csv).toBe("A,B\r\n1,2");
  });

  it("quotes and escapes fields containing commas, quotes, or newlines", () => {
    const csv = tableToCsv({ headers: ["Libellé"], rows: [['Facture "urgente", à traiter\nsuite']] });
    expect(csv).toBe('Libellé\r\n"Facture ""urgente"", à traiter\nsuite"');
  });

  it("leaves plain fields unquoted", () => {
    const csv = tableToCsv({ headers: ["N"], rows: [[42]] });
    expect(csv).toBe("N\r\n42");
  });
});
