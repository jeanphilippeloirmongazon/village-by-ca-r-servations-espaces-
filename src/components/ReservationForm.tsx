"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Space } from "@/lib/supabase/types";
import { createReservation } from "@/lib/data";

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

export default function ReservationForm({ spaces }: { spaces: Space[] }) {
  const searchParams = useSearchParams();
  const preselectedSlug = searchParams.get("space");
  const preselectedSpace = spaces.find((s) => s.slug === preselectedSlug);

  const [spaceId, setSpaceId] = useState(preselectedSpace?.id ?? spaces[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [reservedBy, setReservedBy] = useState("");
  const [email, setEmail] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const selectedSpace = useMemo(
    () => spaces.find((s) => s.id === spaceId) ?? null,
    [spaces, spaceId]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!date || !startTime || !endTime || !title || !reservedBy || !spaceId) {
      setError("Merci de remplir tous les champs obligatoires.");
      return;
    }

    const start = new Date(`${date}T${startTime}`);
    const end = new Date(`${date}T${endTime}`);
    if (end <= start) {
      setError("L'heure de fin doit être après l'heure de début.");
      return;
    }

    setSubmitting(true);
    try {
      await createReservation({
        space_id: spaceId,
        title,
        reserved_by: reservedBy,
        reserved_by_email: email || undefined,
        start_time: start.toISOString(),
        end_time: end.toISOString(),
      });
      setSuccess(true);
      setTitle("");
    } catch {
      setError("La réservation n'a pas pu être enregistrée. Merci de réessayer.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex max-w-lg flex-col gap-4 rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div>
        <label htmlFor="space" className="mb-1 block text-sm font-medium">
          Espace *
        </label>
        <select
          id="space"
          value={spaceId}
          onChange={(e) => setSpaceId(e.target.value)}
          className={inputClass}
        >
          {spaces.map((space) => (
            <option key={space.id} value={space.id}>
              {space.name}
            </option>
          ))}
        </select>

        {selectedSpace && (
          <div className="mt-2 rounded-md bg-zinc-50 px-3 py-2 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            <p className="font-medium">
              Capacité : {selectedSpace.capacity_min}–{selectedSpace.capacity_max} personne
              {selectedSpace.capacity_max > 1 ? "s" : ""}
            </p>
            <p>{selectedSpace.description}</p>
          </div>
        )}
      </div>

      <div>
        <label htmlFor="title" className="mb-1 block text-sm font-medium">
          Objet de la réservation *
        </label>
        <input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
          placeholder="Ex : Point d'équipe"
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label htmlFor="date" className="mb-1 block text-sm font-medium">
            Date *
          </label>
          <input
            id="date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="start" className="mb-1 block text-sm font-medium">
            Début *
          </label>
          <input
            id="start"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="end" className="mb-1 block text-sm font-medium">
            Fin *
          </label>
          <input
            id="end"
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor="reservedBy" className="mb-1 block text-sm font-medium">
          Nom *
        </label>
        <input
          id="reservedBy"
          value={reservedBy}
          onChange={(e) => setReservedBy(e.target.value)}
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {success && (
        <p className="text-sm text-emerald-600 dark:text-emerald-400">
          Réservation enregistrée avec succès.
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
      >
        {submitting ? "Enregistrement…" : "Réserver"}
      </button>
    </form>
  );
}
