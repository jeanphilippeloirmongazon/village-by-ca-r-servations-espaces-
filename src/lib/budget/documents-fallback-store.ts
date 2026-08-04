import { getGlobalStore } from "./global-store";
import type { DocumentRecord } from "./types";

// In-memory demo store for uploaded documents, mirroring
// invoices-fallback-store.ts: usable without Supabase, lost on reload.
// Raw PDF bytes are never retained here (no object storage in demo mode) —
// only the extracted text and pipeline outcome are kept.

const state = getGlobalStore("documents", () => ({
  documents: [] as DocumentRecord[],
  nextId: 1,
}));

export function listFallbackDocuments(): DocumentRecord[] {
  return [...state.documents].sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at));
}

export function findFallbackDocumentByHash(hash: string): DocumentRecord | null {
  return state.documents.find((d) => d.file_hash === hash) ?? null;
}

export function getFallbackDocument(id: string): DocumentRecord | null {
  return state.documents.find((d) => d.id === id) ?? null;
}

export function createFallbackDocument(
  input: Pick<DocumentRecord, "file_name" | "file_hash" | "file_size_bytes">
): DocumentRecord {
  const now = new Date().toISOString();
  const record: DocumentRecord = {
    id: `doc-${state.nextId++}`,
    file_name: input.file_name,
    file_hash: input.file_hash,
    file_size_bytes: input.file_size_bytes,
    status: "pending",
    ocr_used: false,
    raw_text: null,
    error_message: null,
    uploaded_at: now,
    processed_at: null,
    invoice_id: null,
    duplicate_of_document_id: null,
  };
  state.documents.push(record);
  return record;
}

export function updateFallbackDocument(id: string, patch: Partial<DocumentRecord>): DocumentRecord | null {
  const index = state.documents.findIndex((d) => d.id === id);
  if (index === -1) return null;
  state.documents[index] = { ...state.documents[index], ...patch };
  return state.documents[index];
}
