"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { addDays, format, isSameDay } from "date-fns";
import { fr } from "date-fns/locale";
import type { Reservation, Space } from "@/lib/supabase/types";
import { getReservationsInRange } from "@/lib/data";
import { subscribeFallbackReservations } from "@/lib/reservations-store";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { getSpaceColor } from "@/lib/space-colors";
import { getHourSlots, getWeekDays, START_HOUR } from "@/lib/week";
import SpaceFilterButtons from "./SpaceFilterButtons";
import SpaceDescriptionPanel from "./SpaceDescriptionPanel";

const HOUR_HEIGHT = 48; // px

export default function CalendarView({ spaces }: { spaces: Space[] }) {
  const [weekAnchor, setWeekAnchor] = useState(() => new Date());
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);

  const weekDays = useMemo(() => getWeekDays(weekAnchor), [weekAnchor]);
  const hourSlots = useMemo(() => getHourSlots(), []);
  const allSlugs = useMemo(() => spaces.map((s) => s.slug), [spaces]);
  const spaceById = useMemo(() => new Map(spaces.map((s) => [s.id, s])), [spaces]);

  const rangeStartISO = weekDays[0].toISOString();
  const rangeEndISO = addDays(weekDays[weekDays.length - 1], 1).toISOString();

  const reload = useCallback(() => {
    setLoading(true);
    getReservationsInRange(rangeStartISO, rangeEndISO)
      .then(setReservations)
      .finally(() => setLoading(false));
  }, [rangeStartISO, rangeEndISO]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch on mount/week change
    reload();
  }, [reload]);

  useEffect(() => {
    if (isSupabaseConfigured) return;
    return subscribeFallbackReservations(reload);
  }, [reload]);

  const visibleReservations = selectedSlug
    ? reservations.filter((r) => spaceById.get(r.space_id)?.slug === selectedSlug)
    : reservations;

  return (
    <div className="flex flex-col gap-4">
      <SpaceFilterButtons spaces={spaces} selectedSlug={selectedSlug} onSelect={setSelectedSlug} />

      <SpaceDescriptionPanel spaces={spaces} allSlugs={allSlugs} selectedSlug={selectedSlug} />

      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setWeekAnchor((d) => addDays(d, -7))}
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            ← Semaine précédente
          </button>
          <button
            type="button"
            onClick={() => setWeekAnchor(new Date())}
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            Aujourd&apos;hui
          </button>
          <button
            type="button"
            onClick={() => setWeekAnchor((d) => addDays(d, 7))}
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            Semaine suivante →
          </button>
        </div>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Semaine du {format(weekDays[0], "d MMMM", { locale: fr })} au{" "}
          {format(weekDays[weekDays.length - 1], "d MMMM yyyy", { locale: fr })}
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <div className="flex min-w-[720px]">
          <div className="w-16 shrink-0 border-r border-zinc-200 dark:border-zinc-800">
            <div className="h-10 border-b border-zinc-200 dark:border-zinc-800" />
            {hourSlots.map((hour) => (
              <div
                key={hour}
                style={{ height: HOUR_HEIGHT }}
                className="border-b border-zinc-100 pr-2 text-right text-xs text-zinc-400 dark:border-zinc-800"
              >
                {hour}h
              </div>
            ))}
          </div>

          {weekDays.map((day) => {
            const dayReservations = visibleReservations.filter((r) =>
              isSameDay(new Date(r.start_time), day)
            );
            return (
              <div key={day.toISOString()} className="flex-1 border-r border-zinc-100 last:border-r-0 dark:border-zinc-800">
                <div className="flex h-10 flex-col items-center justify-center border-b border-zinc-200 text-xs font-medium dark:border-zinc-800">
                  <span className="capitalize">{format(day, "EEEE", { locale: fr })}</span>
                  <span className="text-zinc-400">{format(day, "d MMM", { locale: fr })}</span>
                </div>
                <div
                  className="relative"
                  style={{ height: HOUR_HEIGHT * hourSlots.length }}
                >
                  {hourSlots.map((hour) => (
                    <div
                      key={hour}
                      style={{ height: HOUR_HEIGHT }}
                      className="border-b border-zinc-100 dark:border-zinc-800"
                    />
                  ))}

                  {dayReservations.map((reservation) => {
                    const space = spaceById.get(reservation.space_id);
                    const color = space ? getSpaceColor(space.slug, allSlugs) : null;
                    const start = new Date(reservation.start_time);
                    const end = new Date(reservation.end_time);
                    const startOffset =
                      (start.getHours() - START_HOUR) * HOUR_HEIGHT +
                      (start.getMinutes() / 60) * HOUR_HEIGHT;
                    const durationHeight =
                      ((end.getTime() - start.getTime()) / 3_600_000) * HOUR_HEIGHT;

                    return (
                      <div
                        key={reservation.id}
                        style={{ top: startOffset, height: Math.max(durationHeight, 20) }}
                        className={`absolute left-1 right-1 overflow-hidden rounded-md border px-2 py-1 text-xs ${
                          color ? `${color.bg} ${color.border} ${color.text}` : "bg-zinc-100 border-zinc-300"
                        }`}
                      >
                        <p className="font-semibold">{space?.name}</p>
                        <p className="truncate">{reservation.title}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {loading && <p className="text-sm text-zinc-400">Chargement du planning…</p>}
      {!isSupabaseConfigured && (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          Supabase n&apos;est pas configuré (voir .env.local.example) : les réservations sont
          stockées localement pour la démo et ne sont pas persistées.
        </p>
      )}
    </div>
  );
}
