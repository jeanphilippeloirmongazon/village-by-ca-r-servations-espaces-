import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ORG_ID } from "./fallback-data";
import {
  createFallbackCategory,
  listFallbackBudgets,
  listFallbackCategories,
  updateFallbackCategory,
  upsertFallbackBudget,
} from "./categories-fallback-store";
import type { Budget, BudgetCategory } from "./types";

export async function listAllCategoriesWithBudgets(
  fiscalYearId: string
): Promise<{ category: BudgetCategory; budget: Budget | null }[]> {
  if (!isSupabaseConfigured) {
    const budgets = listFallbackBudgets(fiscalYearId);
    return listFallbackCategories().map((category) => ({
      category,
      budget: budgets.find((b) => b.category_id === category.id) ?? null,
    }));
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: categories }, { data: budgets }] = await Promise.all([
    supabase.from("budget_categories").select("*").order("sort_order"),
    supabase.from("budgets").select("*").eq("fiscal_year_id", fiscalYearId),
  ]);

  return (categories ?? []).map((category) => ({
    category,
    budget: (budgets ?? []).find((b) => b.category_id === category.id) ?? null,
  }));
}

export async function createCategory(input: { code: string; name: string }): Promise<BudgetCategory> {
  if (!isSupabaseConfigured) return createFallbackCategory(input);

  const supabase = await createSupabaseServerClient();
  const { data: maxSort } = await supabase
    .from("budget_categories")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase
    .from("budget_categories")
    .insert({ organization_id: ORG_ID, code: input.code, name: input.name, sort_order: (maxSort?.sort_order ?? 0) + 1 })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateCategory(
  id: string,
  patch: Partial<Pick<BudgetCategory, "name" | "is_active">>
): Promise<BudgetCategory | null> {
  if (!isSupabaseConfigured) return updateFallbackCategory(id, patch);

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("budget_categories").update(patch).eq("id", id).select("*").maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertBudget(input: {
  categoryId: string;
  fiscalYearId: string;
  annualAmountHT: number;
  monthlyAmountHT: number | null;
}): Promise<Budget> {
  if (!isSupabaseConfigured) return upsertFallbackBudget(input);

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("budgets")
    .upsert(
      {
        category_id: input.categoryId,
        fiscal_year_id: input.fiscalYearId,
        annual_amount_ht: input.annualAmountHT,
        monthly_amount_ht: input.monthlyAmountHT,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "category_id,fiscal_year_id" }
    )
    .select("*")
    .single();
  if (error) throw error;
  return data;
}
