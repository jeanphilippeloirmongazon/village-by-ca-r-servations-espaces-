"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/budget/auth";
import { recordAuditLog } from "@/lib/budget/audit-log";
import { createUser, updateUserRole } from "@/lib/budget/users-data";
import type { Role } from "@/lib/budget/auth";

export async function createUserAction(formData: FormData) {
  const actor = await requireRole("admin");

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const role = String(formData.get("role") ?? "reader") as Role;

  if (!email || !password || !fullName) throw new Error("Email, mot de passe et nom complet sont requis.");
  if (password.length < 8) throw new Error("Le mot de passe doit contenir au moins 8 caractères.");

  await createUser({ email, password, fullName, role });
  await recordAuditLog(actor, { tableName: "profiles", recordId: email, action: "insert", newValue: { email, fullName, role } });

  revalidatePath("/budget/admin/utilisateurs");
}

export async function updateUserRoleAction(userId: string, formData: FormData) {
  const actor = await requireRole("admin");

  const role = String(formData.get("role") ?? "reader") as Role;
  await updateUserRole(userId, role);
  await recordAuditLog(actor, { tableName: "profiles", recordId: userId, action: "update", newValue: { role } });

  revalidatePath("/budget/admin/utilisateurs");
}
