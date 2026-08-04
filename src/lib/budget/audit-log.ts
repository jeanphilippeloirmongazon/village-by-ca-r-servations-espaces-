import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ORG_ID } from "./fallback-data";
import { listFallbackAuditLog, recordFallbackAuditLog } from "./audit-log-fallback-store";
import type { CurrentUser } from "./auth";

export type AuditLogEntry = {
  id: string;
  tableName: string;
  recordId: string;
  action: string;
  oldValue: unknown;
  newValue: unknown;
  actorLabel: string;
  createdAt: string;
};

/**
 * Records an administrative action for the audit journal
 * (/budget/admin/journal). Best-effort: a logging failure never blocks the
 * action it's recording — surfaced via console.error instead.
 */
export async function recordAuditLog(
  actor: CurrentUser,
  input: { tableName: string; recordId: string; action: string; oldValue?: unknown; newValue?: unknown }
): Promise<void> {
  try {
    if (!isSupabaseConfigured) {
      recordFallbackAuditLog({
        table_name: input.tableName,
        record_id: input.recordId,
        action: input.action,
        old_value: input.oldValue ?? null,
        new_value: input.newValue ?? null,
        actor_label: `${actor.fullName} (${actor.email})`,
      });
      return;
    }

    const supabase = await createSupabaseServerClient();
    await supabase.from("audit_logs").insert({
      organization_id: ORG_ID,
      table_name: input.tableName,
      record_id: input.recordId,
      action: input.action,
      old_value: input.oldValue ?? null,
      new_value: input.newValue ?? null,
      actor_id: actor.id,
    });
  } catch (error) {
    console.error("audit log write failed", error);
  }
}

export async function listAuditLog(): Promise<AuditLogEntry[]> {
  if (!isSupabaseConfigured) {
    return listFallbackAuditLog().map((e) => ({
      id: e.id,
      tableName: e.table_name,
      recordId: e.record_id,
      action: e.action,
      oldValue: e.old_value,
      newValue: e.new_value,
      actorLabel: e.actor_label,
      createdAt: e.created_at,
    }));
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("audit_logs")
    .select("*, profiles(full_name)")
    .order("created_at", { ascending: false })
    .limit(200);

  return (data ?? []).map((row) => ({
    id: row.id,
    tableName: row.table_name,
    recordId: row.record_id,
    action: row.action,
    oldValue: row.old_value,
    newValue: row.new_value,
    actorLabel: row.profiles?.full_name ?? row.actor_id ?? "—",
    createdAt: row.created_at,
  }));
}
