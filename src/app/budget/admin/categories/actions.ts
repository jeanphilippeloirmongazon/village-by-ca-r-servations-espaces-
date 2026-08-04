"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/budget/auth";
import { recordAuditLog } from "@/lib/budget/audit-log";
import { createCategory, updateCategory, upsertBudget } from "@/lib/budget/admin-categories-data";
import { getFiscalYearContext } from "@/lib/budget/data";
import { matchBudgetImportRows } from "@/lib/budget/budget-import";
import { parseBudgetImportFile } from "@/lib/budget/budget-import-parser";
import type { BudgetImportResult } from "@/lib/budget/budget-import";

export async function createCategoryAction(formData: FormData) {
  const actor = await requireRole("admin");

  const code = String(formData.get("code") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!code || !name) throw new Error("Code et nom sont requis.");

  const category = await createCategory({ code, name });
  await recordAuditLog(actor, { tableName: "budget_categories", recordId: category.id, action: "insert", newValue: category });

  revalidatePath("/budget/admin/categories");
  revalidatePath("/budget");
}

export async function updateCategoryAction(categoryId: string, formData: FormData) {
  const actor = await requireRole("admin");

  const name = String(formData.get("name") ?? "").trim();
  const isActive = formData.get("is_active") === "on";
  const updated = await updateCategory(categoryId, { name, is_active: isActive });
  await recordAuditLog(actor, { tableName: "budget_categories", recordId: categoryId, action: "update", newValue: updated });

  revalidatePath("/budget/admin/categories");
  revalidatePath("/budget");
  revalidatePath("/budget/factures");
}

export async function updateBudgetAction(categoryId: string, fiscalYearId: string, formData: FormData) {
  const actor = await requireRole("admin");

  const annualAmountHT = Number(formData.get("annual_amount_ht"));
  const monthlyRaw = formData.get("monthly_amount_ht");
  const monthlyAmountHT = monthlyRaw && String(monthlyRaw).trim() !== "" ? Number(monthlyRaw) : null;

  const budget = await upsertBudget({ categoryId, fiscalYearId, annualAmountHT, monthlyAmountHT });
  await recordAuditLog(actor, { tableName: "budgets", recordId: budget.id, action: "update", newValue: budget });

  revalidatePath("/budget/admin/categories");
  revalidatePath("/budget");
}

export async function importBudgetsAction(formData: FormData): Promise<BudgetImportResult & { applied: number }> {
  const actor = await requireRole("admin");

  const file = formData.get("file");
  if (!(file instanceof File)) throw new Error("Aucun fichier reçu.");

  const buffer = Buffer.from(await file.arrayBuffer());
  const rows = await parseBudgetImportFile(buffer);

  const { fiscalYear, categories } = await getFiscalYearContext(new Date().getFullYear());
  const result = matchBudgetImportRows(rows, categories);

  for (const match of result.matched) {
    const budget = await upsertBudget({
      categoryId: match.category.id,
      fiscalYearId: fiscalYear.id,
      annualAmountHT: match.annualHT,
      monthlyAmountHT: match.monthlyHT,
    });
    await recordAuditLog(actor, {
      tableName: "budgets",
      recordId: budget.id,
      action: "import",
      newValue: { category: match.category.name, annualHT: match.annualHT, monthlyHT: match.monthlyHT },
    });
  }

  revalidatePath("/budget/admin/categories");
  revalidatePath("/budget");

  return { ...result, applied: result.matched.length };
}
