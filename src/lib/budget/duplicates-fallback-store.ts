import { getGlobalStore } from "./global-store";
import type { DuplicateCandidateStatus, DuplicateSignal } from "./types";

// In-memory demo store, mirroring the other *-fallback-store.ts modules:
// usable without Supabase, lost on reload.

export type StoredDuplicateCandidate = {
  id: string;
  invoice_a_id: string;
  invoice_b_id: string;
  similarity_score: number;
  matched_signals: DuplicateSignal[];
  status: DuplicateCandidateStatus;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
};

const state = getGlobalStore("duplicateCandidates", () => ({
  candidates: [] as StoredDuplicateCandidate[],
  nextId: 1,
}));

export function listFallbackDuplicateCandidates(): StoredDuplicateCandidate[] {
  return [...state.candidates].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getFallbackDuplicateCandidate(id: string): StoredDuplicateCandidate | null {
  return state.candidates.find((c) => c.id === id) ?? null;
}

/** Finds an existing pending/resolved candidate for this unordered pair, regardless of a/b order. */
export function findFallbackDuplicateCandidate(invoiceAId: string, invoiceBId: string): StoredDuplicateCandidate | null {
  return (
    state.candidates.find(
      (c) =>
        (c.invoice_a_id === invoiceAId && c.invoice_b_id === invoiceBId) ||
        (c.invoice_a_id === invoiceBId && c.invoice_b_id === invoiceAId)
    ) ?? null
  );
}

export function createFallbackDuplicateCandidate(input: {
  invoice_a_id: string;
  invoice_b_id: string;
  similarity_score: number;
  matched_signals: DuplicateSignal[];
}): StoredDuplicateCandidate {
  const record: StoredDuplicateCandidate = {
    id: `dup-${state.nextId++}`,
    invoice_a_id: input.invoice_a_id,
    invoice_b_id: input.invoice_b_id,
    similarity_score: input.similarity_score,
    matched_signals: input.matched_signals,
    status: "pending",
    created_at: new Date().toISOString(),
    reviewed_at: null,
    reviewed_by: null,
  };
  state.candidates.push(record);
  return record;
}

export function resolveFallbackDuplicateCandidate(
  id: string,
  status: "confirmed" | "rejected"
): StoredDuplicateCandidate | null {
  const index = state.candidates.findIndex((c) => c.id === id);
  if (index === -1) return null;
  state.candidates[index] = {
    ...state.candidates[index],
    status,
    reviewed_at: new Date().toISOString(),
    reviewed_by: "Utilisateur démo",
  };
  return state.candidates[index];
}
