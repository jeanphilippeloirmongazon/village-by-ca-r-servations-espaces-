import { getGlobalStore } from "./global-store";
import { ORG_ID, SEED_BUDGETS, SEED_CATEGORIES } from "./fallback-data";
import type { Budget, BudgetCategory } from "./types";

const state = getGlobalStore("categories", () => ({
  categories: SEED_CATEGORIES.map((c) => ({ ...c })),
  budgets: SEED_BUDGETS.map((b) => ({ ...b })),
  nextId: 1,
}));

export function listFallbackCategories(): BudgetCategory[] {
  return [...state.categories].sort((a, b) => a.sort_order - b.sort_order);
}

export function listFallbackBudgets(fiscalYearId: string): Budget[] {
  return state.budgets.filter((b) => b.fiscal_year_id === fiscalYearId);
}

export function createFallbackCategory(input: { code: string; name: string }): BudgetCategory {
  const maxSort = state.categories.reduce((max, c) => Math.max(max, c.sort_order), 0);
  const category: BudgetCategory = {
    id: `cat-custom-${state.nextId++}`,
    organization_id: ORG_ID,
    code: input.code,
    name: input.name,
    sort_order: maxSort + 1,
    is_active: true,
    created_at: new Date().toISOString(),
  };
  state.categories.push(category);
  return category;
}

export function updateFallbackCategory(id: string, patch: Partial<Pick<BudgetCategory, "name" | "is_active">>): BudgetCategory | null {
  const index = state.categories.findIndex((c) => c.id === id);
  if (index === -1) return null;
  state.categories[index] = { ...state.categories[index], ...patch };
  return state.categories[index];
}

export function upsertFallbackBudget(input: {
  categoryId: string;
  fiscalYearId: string;
  annualAmountHT: number;
  monthlyAmountHT: number | null;
}): Budget {
  const index = state.budgets.findIndex((b) => b.category_id === input.categoryId && b.fiscal_year_id === input.fiscalYearId);
  if (index === -1) {
    const budget: Budget = {
      id: `budget-custom-${state.nextId++}`,
      category_id: input.categoryId,
      fiscal_year_id: input.fiscalYearId,
      annual_amount_ht: input.annualAmountHT,
      monthly_amount_ht: input.monthlyAmountHT,
    };
    state.budgets.push(budget);
    return budget;
  }
  state.budgets[index] = {
    ...state.budgets[index],
    annual_amount_ht: input.annualAmountHT,
    monthly_amount_ht: input.monthlyAmountHT,
  };
  return state.budgets[index];
}
