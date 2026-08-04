import { getGlobalStore } from "./global-store";
import type { ExclusionReason } from "./types";

// In-memory demo store, mirroring the other *-fallback-store.ts modules:
// usable without Supabase, lost on reload.

export type StoredExclusion = {
  id: string;
  invoice_id: string;
  reason: ExclusionReason;
  linked_invoice_id: string | null;
  decided_by: string;
  decided_at: string;
  comment: string | null;
  reintegrated_at: string | null;
  reintegrated_by: string | null;
};

const state = getGlobalStore("exclusions", () => ({
  exclusions: [] as StoredExclusion[],
  nextId: 1,
}));

export function listFallbackExclusions(): StoredExclusion[] {
  return [...state.exclusions].sort((a, b) => b.decided_at.localeCompare(a.decided_at));
}

export function createFallbackExclusion(input: {
  invoice_id: string;
  reason: ExclusionReason;
  linked_invoice_id: string | null;
  comment: string | null;
}): StoredExclusion {
  const record: StoredExclusion = {
    id: `excl-${state.nextId++}`,
    invoice_id: input.invoice_id,
    reason: input.reason,
    linked_invoice_id: input.linked_invoice_id,
    decided_by: "Utilisateur démo",
    decided_at: new Date().toISOString(),
    comment: input.comment,
    reintegrated_at: null,
    reintegrated_by: null,
  };
  state.exclusions.push(record);
  return record;
}

export function reintegrateFallbackExclusion(id: string): StoredExclusion | null {
  const index = state.exclusions.findIndex((e) => e.id === id);
  if (index === -1) return null;
  state.exclusions[index] = {
    ...state.exclusions[index],
    reintegrated_at: new Date().toISOString(),
    reintegrated_by: "Utilisateur démo",
  };
  return state.exclusions[index];
}
