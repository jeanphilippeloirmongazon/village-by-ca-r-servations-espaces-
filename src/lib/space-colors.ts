// Stable color per space slug, used for filter buttons and calendar blocks.
const PALETTE = [
  { bg: "bg-blue-100", border: "border-blue-400", text: "text-blue-900", solid: "bg-blue-500" },
  { bg: "bg-violet-100", border: "border-violet-400", text: "text-violet-900", solid: "bg-violet-500" },
  { bg: "bg-amber-100", border: "border-amber-400", text: "text-amber-900", solid: "bg-amber-500" },
  { bg: "bg-emerald-100", border: "border-emerald-400", text: "text-emerald-900", solid: "bg-emerald-500" },
  { bg: "bg-teal-100", border: "border-teal-400", text: "text-teal-900", solid: "bg-teal-500" },
  { bg: "bg-cyan-100", border: "border-cyan-400", text: "text-cyan-900", solid: "bg-cyan-500" },
  { bg: "bg-rose-100", border: "border-rose-400", text: "text-rose-900", solid: "bg-rose-500" },
  { bg: "bg-orange-100", border: "border-orange-400", text: "text-orange-900", solid: "bg-orange-500" },
] as const;

export function getSpaceColor(slug: string, spaceSlugs: string[]) {
  const index = spaceSlugs.indexOf(slug);
  return PALETTE[(index < 0 ? 0 : index) % PALETTE.length];
}
