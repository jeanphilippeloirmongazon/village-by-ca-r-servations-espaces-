"use client";

import { useState } from "react";
import { createUserAction } from "@/app/budget/admin/utilisateurs/actions";

export default function CreateUserForm() {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    try {
      await createUserAction(formData);
      setSuccess(`Compte créé pour ${formData.get("email")}.`);
      e.currentTarget.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de la création du compte.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-medium text-zinc-600 dark:text-zinc-400">Nom complet</span>
        <input name="full_name" required className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-medium text-zinc-600 dark:text-zinc-400">Email</span>
        <input type="email" name="email" required className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-medium text-zinc-600 dark:text-zinc-400">Mot de passe provisoire</span>
        <input type="password" name="password" required minLength={8} className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        <span className="font-medium text-zinc-600 dark:text-zinc-400">Rôle</span>
        <select name="role" defaultValue="reader" className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900">
          <option value="reader">Lecteur</option>
          <option value="manager">Gestionnaire</option>
          <option value="admin">Administrateur</option>
        </select>
      </label>
      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900"
      >
        {isSubmitting ? "Création…" : "Créer le compte"}
      </button>
      {error && <p className="w-full text-sm text-red-600 dark:text-red-400">{error}</p>}
      {success && <p className="w-full text-sm text-green-700 dark:text-green-400">{success}</p>}
    </form>
  );
}
