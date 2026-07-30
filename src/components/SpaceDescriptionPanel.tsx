import type { Space } from "@/lib/supabase/types";
import { getSpaceColor } from "@/lib/space-colors";

export default function SpaceDescriptionPanel({
  spaces,
  allSlugs,
  selectedSlug,
}: {
  spaces: Space[];
  allSlugs: string[];
  selectedSlug: string | null;
}) {
  const visibleSpaces = selectedSlug
    ? spaces.filter((s) => s.slug === selectedSlug)
    : spaces;

  return (
    <section
      aria-label="Descriptif des espaces"
      className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        Descriptif des espaces
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {visibleSpaces.map((space) => {
          const color = getSpaceColor(space.slug, allSlugs);
          return (
            <div
              key={space.id}
              className={`rounded-md border p-3 ${color.bg} ${color.border} dark:border-zinc-700 dark:bg-zinc-800`}
            >
              <p className={`text-sm font-semibold ${color.text} dark:text-zinc-100`}>
                {space.name}
              </p>
              <p className="mt-1 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Capacité : {space.capacity_min}–{space.capacity_max} personne
                {space.capacity_max > 1 ? "s" : ""}
              </p>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">{space.description}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
