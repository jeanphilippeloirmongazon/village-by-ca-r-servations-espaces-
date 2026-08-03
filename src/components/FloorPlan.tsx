"use client";

import Link from "next/link";
import type { Space } from "@/lib/supabase/types";
import Tooltip from "./Tooltip";

const MEETING_ROOM_HOTSPOTS: { slug: string; xPct: number; yPct: number }[] = [
  { slug: "salle-visio", xPct: 43, yPct: 45 },
  { slug: "sauna-a-idees", xPct: 62, yPct: 45 },
  { slug: "salle-de-reunion", xPct: 50, yPct: 68 },
];

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 10h18" strokeLinecap="round" />
    </svg>
  );
}

function DeskRoom({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g className="text-zinc-400 dark:text-zinc-600">
      <rect x={x} y={y} width={w} height={h} fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x={x + w / 2 - 10} y={y + h / 2 - 8} width={20} height={16} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </g>
  );
}

/** Static, schematic floor plan drawing (not a traced copy of any real building plan). */
function FloorPlanBackground() {
  const leftRooms = Array.from({ length: 5 }, (_, i) => 180 + i * 100);
  const rightRooms = Array.from({ length: 5 }, (_, i) => 180 + i * 100);

  return (
    <svg
      viewBox="0 0 1090 730"
      role="img"
      aria-label="Plan de l'étage"
      className="w-full rounded-lg border border-zinc-200 bg-white text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
    >
      {/* Building outline */}
      <rect x="20" y="20" width="1050" height="690" fill="none" stroke="currentColor" strokeWidth="3" />

      {/* Break room, top */}
      <rect x="380" y="20" width="330" height="120" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-zinc-400 dark:text-zinc-600" />
      <text x="545" y="85" textAnchor="middle" className="fill-zinc-400 text-[13px] dark:fill-zinc-600">
        Espace détente
      </text>

      {/* Left column of offices/desks */}
      {leftRooms.map((y) => (
        <DeskRoom key={`l-${y}`} x={60} y={y} w={200} h={80} />
      ))}

      {/* Right column of offices/desks */}
      {rightRooms.map((y) => (
        <DeskRoom key={`r-${y}`} x={830} y={y} w={200} h={80} />
      ))}

      {/* Central meeting-room pod: Salle Visio | Sauna à idées */}
      <rect x="390" y="230" width="310" height="200" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="545" y1="230" x2="545" y2="430" stroke="currentColor" strokeWidth="2" />
      <text x="467" y="255" textAnchor="middle" className="text-[13px] font-medium">
        Salle Visio
      </text>
      <text x="622" y="255" textAnchor="middle" className="text-[13px] font-medium">
        Sauna à idées
      </text>

      {/* Salle de réunion, below the pod */}
      <rect x="420" y="460" width="250" height="150" fill="none" stroke="currentColor" strokeWidth="2" />
      <text x="545" y="485" textAnchor="middle" className="text-[13px] font-medium">
        Salle de réunion
      </text>
    </svg>
  );
}

export default function FloorPlan({ spaces }: { spaces: Space[] }) {
  const spaceBySlug = new Map(spaces.map((s) => [s.slug, s]));

  return (
    <div className="relative mx-auto w-full max-w-3xl">
      <FloorPlanBackground />

      {MEETING_ROOM_HOTSPOTS.map(({ slug, xPct, yPct }) => {
        const space = spaceBySlug.get(slug);
        if (!space) return null;

        return (
          <div
            key={slug}
            style={{ left: `${xPct}%`, top: `${yPct}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            <Tooltip
              label={`Capacité : ${space.capacity_min}–${space.capacity_max} pers. — ${space.description}`}
            >
              <Link
                href={`/reserver?space=${space.slug}`}
                className="group flex flex-col items-center gap-1"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md ring-2 ring-white transition-transform group-hover:scale-110 dark:ring-zinc-900">
                  <CalendarIcon />
                </span>
                <span className="whitespace-nowrap rounded bg-white/90 px-1.5 py-0.5 text-[11px] font-medium text-zinc-800 shadow-sm dark:bg-zinc-900/90 dark:text-zinc-100">
                  {space.name}
                </span>
              </Link>
            </Tooltip>
          </div>
        );
      })}
    </div>
  );
}
