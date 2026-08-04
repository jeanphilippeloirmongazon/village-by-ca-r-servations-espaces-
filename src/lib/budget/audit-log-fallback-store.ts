import { getGlobalStore } from "./global-store";

export type StoredAuditLogEntry = {
  id: string;
  table_name: string;
  record_id: string;
  action: string;
  old_value: unknown;
  new_value: unknown;
  actor_label: string;
  created_at: string;
};

const state = getGlobalStore("auditLog", () => ({
  entries: [] as StoredAuditLogEntry[],
  nextId: 1,
}));

export function listFallbackAuditLog(): StoredAuditLogEntry[] {
  return [...state.entries].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function recordFallbackAuditLog(input: {
  table_name: string;
  record_id: string;
  action: string;
  old_value: unknown;
  new_value: unknown;
  actor_label: string;
}): StoredAuditLogEntry {
  const entry: StoredAuditLogEntry = {
    id: `audit-${state.nextId++}`,
    created_at: new Date().toISOString(),
    ...input,
  };
  state.entries.push(entry);
  return entry;
}
