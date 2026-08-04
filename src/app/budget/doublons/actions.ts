"use server";

import { revalidatePath } from "next/cache";
import { excludeInvoice } from "@/lib/budget/exclusions-data";
import { markDuplicateCandidateConfirmed, rejectDuplicateCandidate } from "@/lib/budget/duplicates-data";
import { requireRole } from "@/lib/budget/auth";

export async function confirmDuplicateAction(
  candidateId: string,
  invoiceToExcludeId: string,
  keptInvoiceId: string
) {
  await requireRole("manager");
  await excludeInvoice({
    invoiceId: invoiceToExcludeId,
    reason: "duplicate",
    linkedInvoiceId: keptInvoiceId,
    comment: null,
  });
  await markDuplicateCandidateConfirmed(candidateId);
  revalidatePath("/budget/doublons");
  revalidatePath("/budget/factures");
  revalidatePath("/budget/exclus");
  revalidatePath("/budget");
}

export async function rejectDuplicateAction(candidateId: string) {
  await requireRole("manager");
  await rejectDuplicateCandidate(candidateId);
  revalidatePath("/budget/doublons");
}
