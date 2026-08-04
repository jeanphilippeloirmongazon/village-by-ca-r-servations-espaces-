"use server";

import { revalidatePath } from "next/cache";
import { reintegrateExclusion } from "@/lib/budget/exclusions-data";

export async function reintegrateExclusionAction(exclusionId: string, invoiceId: string) {
  await reintegrateExclusion(exclusionId, invoiceId);
  revalidatePath("/budget/exclus");
  revalidatePath("/budget/factures");
  revalidatePath("/budget");
}
