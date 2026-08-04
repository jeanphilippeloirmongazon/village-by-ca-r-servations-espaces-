import ExcelJS from "exceljs";
import type { ExportTable } from "./export-rows";

export async function tableToWorkbookBuffer(sheetName: string, table: ExportTable): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName.slice(0, 31)); // Excel sheet name length limit

  sheet.addRow(table.headers);
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F0EE" } };
  });

  for (const row of table.rows) sheet.addRow(row);

  sheet.columns.forEach((column) => {
    column.width = 20;
  });
  sheet.views = [{ state: "frozen", ySplit: 1 }];

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
