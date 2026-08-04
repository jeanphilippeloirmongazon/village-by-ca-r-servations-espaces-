import ExcelJS from "exceljs";
import type { BudgetImportRow } from "./budget-import";

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .trim();
}

function cellNumber(value: ExcelJS.CellValue): number | null {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value.replace(/\s/g, "").replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Parses an uploaded budget spreadsheet. Expects a header row containing a
 * category column ("Catégorie" or "Code") and an annual HT budget column
 * ("Budget annuel HT"); a monthly budget column is optional. Column order
 * doesn't matter — headers are matched by name, not position.
 */
export async function parseBudgetImportFile(buffer: Buffer): Promise<BudgetImportRow[]> {
  const workbook = new ExcelJS.Workbook();
  // exceljs's bundled type declarations lag behind @types/node's Buffer
  // generic — this is a type-only mismatch, not a runtime one.
  await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];

  const headerRow = sheet.getRow(1);
  const columnIndex: { category: number | null; annual: number | null; monthly: number | null } = {
    category: null,
    annual: null,
    monthly: null,
  };

  headerRow.eachCell((cell, colNumber) => {
    const header = normalizeHeader(cell.value);
    if (header.includes("catégorie") || header.includes("categorie") || header === "code") {
      columnIndex.category = colNumber;
    } else if (header.includes("annuel")) {
      columnIndex.annual = colNumber;
    } else if (header.includes("mensuel")) {
      columnIndex.monthly = colNumber;
    }
  });

  if (columnIndex.category === null || columnIndex.annual === null) return [];

  const rows: BudgetImportRow[] = [];
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
    const row = sheet.getRow(rowNumber);
    const categoryLabel = String(row.getCell(columnIndex.category).value ?? "").trim();
    const annualHT = cellNumber(row.getCell(columnIndex.annual).value);
    if (!categoryLabel || annualHT === null) continue;

    const monthlyHT = columnIndex.monthly !== null ? cellNumber(row.getCell(columnIndex.monthly).value) : null;
    rows.push({ categoryLabel, annualHT, monthlyHT });
  }

  return rows;
}
