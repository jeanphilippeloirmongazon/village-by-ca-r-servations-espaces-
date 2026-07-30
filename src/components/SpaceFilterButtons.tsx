"use client";

import type { Space } from "@/lib/supabase/types";
import { getSpaceColor } from "@/lib/space-colors";
import Tooltip from "./Tooltip";

export default function SpaceFilterButtons({
  spaces,
  selectedSlug,
  onSelect,
}: {
  spaces: Space[];
  selectedSlug: string | null;
  onSelect: (slug: string | null) => void;
}) {
  const slugs = spaces.map((s) => s.slug);

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer le calendrier par espace">
      <button
        type="button"
        onClick={() => onSelect(null)}
        className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
          selectedSlug === null
            ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
            : "border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        }`}
      >
        Tous les espaces
      </button>

      {spaces.map((space) => {
        const color = getSpaceColor(space.slug, slugs);
        const active = selectedSlug === space.slug;
        return (
          <Tooltip
            key={space.id}
            label={`Capacité : ${space.capacity_min}–${space.capacity_max} pers. — ${space.description}`}
          >
            <button
              type="button"
              onClick={() => onSelect(active ? null : space.slug)}
              aria-pressed={active}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? `${color.solid} border-transparent text-white`
                  : `border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800`
              }`}
            >
              {space.name}
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}
