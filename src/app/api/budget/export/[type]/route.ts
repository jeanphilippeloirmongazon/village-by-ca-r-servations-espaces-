import { NextRequest, NextResponse } from "next/server";
import { getBudgetDashboardData, getFiscalYearContext } from "@/lib/budget/data";
import { listInvoices, getInvoicesForYear } from "@/lib/budget/invoices-data";
import { listExcludedDocuments } from "@/lib/budget/exclusions-data";
import { computeMonthlyPivot } from "@/lib/budget/monthly-synthesis";
import {
  buildBudgetSynthesisTable,
  buildExcludedDocumentsTable,
  buildFacturesTable,
  buildMonthlySynthesisTable,
  tableToCsv,
} from "@/lib/budget/export-rows";
import { tableToWorkbookBuffer } from "@/lib/budget/excel-workbook";
import type { ExportTable } from "@/lib/budget/export-rows";

const EXPORT_TYPES = ["factures", "budget", "synthese", "exclus"] as const;
type ExportType = (typeof EXPORT_TYPES)[number];

const FILE_LABELS: Record<ExportType, string> = {
  factures: "factures",
  budget: "budget-vs-realise",
  synthese: "synthese-mensuelle",
  exclus: "documents-exclus",
};

async function buildTable(type: ExportType, year: number): Promise<ExportTable> {
  switch (type) {
    case "factures": {
      const [{ categories }, invoices] = await Promise.all([
        getFiscalYearContext(year),
        listInvoices({ year }),
      ]);
      return buildFacturesTable(invoices, categories);
    }
    case "budget": {
      const dashboard = await getBudgetDashboardData(new Date(year, 5, 30));
      return buildBudgetSynthesisTable(dashboard.rows);
    }
    case "synthese": {
      const [{ categories, budgets }, invoices] = await Promise.all([
        getFiscalYearContext(year),
        getInvoicesForYear(year),
      ]);
      return buildMonthlySynthesisTable(computeMonthlyPivot(categories, budgets, invoices));
    }
    case "exclus": {
      const exclusions = await listExcludedDocuments();
      return buildExcludedDocumentsTable(exclusions);
    }
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (!EXPORT_TYPES.includes(type as ExportType)) {
    return NextResponse.json({ error: "Type d'export inconnu." }, { status: 404 });
  }

  const searchParams = request.nextUrl.searchParams;
  const year = Number(searchParams.get("year")) || new Date().getFullYear();
  const format = searchParams.get("format") === "csv" ? "csv" : "xlsx";

  const exportType = type as ExportType;
  const table = await buildTable(exportType, year);
  const fileBase = `${FILE_LABELS[exportType]}-${year}`;

  if (format === "csv") {
    // UTF-8 BOM so Excel opens accented French text correctly.
    const csv = "﻿" + tableToCsv(table);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileBase}.csv"`,
      },
    });
  }

  const buffer = await tableToWorkbookBuffer(FILE_LABELS[exportType], table);
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileBase}.xlsx"`,
    },
  });
}
