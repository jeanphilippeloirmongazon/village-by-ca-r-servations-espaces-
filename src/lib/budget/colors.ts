import type { BudgetStatus } from "./types";

// Validated categorical palette (8 slots, fixed order — never cycled per
// category). Passes adjacent-pair CVD/contrast checks in both light and dark.
export const CATEGORICAL_LIGHT = [
  "#2a78d6", // blue
  "#eb6834", // orange
  "#1baf7a", // aqua
  "#eda100", // yellow
  "#e87ba4", // magenta
  "#008300", // green
  "#4a3aa7", // violet
  "#e34948", // red
];

export const CATEGORICAL_DARK = [
  "#3987e5",
  "#d95926",
  "#199e70",
  "#c98500",
  "#d55181",
  "#008300",
  "#9085e9",
  "#e66767",
];

// Status colors are reserved for budget health — never reused as a series color.
export const STATUS_COLORS: Record<BudgetStatus, { light: string; dark: string; label: string }> = {
  green: { light: "#0ca30c", dark: "#0ca30c", label: "Respecté" },
  orange: { light: "#fab219", dark: "#fab219", label: "À risque" },
  red: { light: "#d03b3b", dark: "#d03b3b", label: "Dépassé" },
  gray: { light: "#898781", dark: "#898781", label: "Non renseigné" },
};

export function categoryColor(index: number, isDark: boolean): string {
  const palette = isDark ? CATEGORICAL_DARK : CATEGORICAL_LIGHT;
  return palette[index % palette.length];
}
