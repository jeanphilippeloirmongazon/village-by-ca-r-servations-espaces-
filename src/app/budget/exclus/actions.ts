"use server";

import { revalidatePath } from "next/cache";
import { reintegrateExclusion } from "@/lib/budget/exclusions-data";
import { requireRole } from "@/lib/budget/auth";

export async function reintegrateExclusionAction(exclusionId: string, invoiceId: string) {
  await requireRole("manager");
  await reintegrateExclusion(exclusionId, invoiceId);
  revalidatePath("/budget/exclus");
  revalidatePath("/budget/factures");
  revalidatePath("/budget");
}
