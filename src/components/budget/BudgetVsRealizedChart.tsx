"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CategorySynthesis } from "@/lib/budget/types";
import { formatEUR } from "@/lib/budget/format";
import { usePrefersDark } from "@/lib/budget/use-prefers-dark";

// Two fixed series colors (not per-category identity): the categorical
// palette's slot 1 (blue) for budget, slot 8 (red) reused here would clash
// with the "dépassé" status, so réalisé uses slot 3 (aqua) instead.
const BUDGET_COLOR = { light: "#2a78d6", dark: "#3987e5" };
const REALIZED_COLOR = { light: "#1baf7a", dark: "#199e70" };

export default function BudgetVsRealizedChart({ rows }: { rows: CategorySynthesis[] }) {
  const isDark = usePrefersDark();
  const gridColor = isDark ? "#2c2c2a" : "#e1e0d9";
  const inkColor = isDark ? "#c3c2b7" : "#52514e";

  const data = rows.map((row) => ({
    name: row.category.name.length > 18 ? `${row.category.name.slice(0, 16)}…` : row.category.name,
    fullName: row.category.name,
    "Budget HT": row.annualBudgetHT,
    "Réalisé HT": row.realizedHT,
  }));

  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 48 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11, fill: inkColor }}
          angle={-30}
          textAnchor="end"
          interval={0}
          height={64}
        />
        <YAxis tick={{ fontSize: 11, fill: inkColor }} tickFormatter={(v) => formatEUR(v)} width={70} />
        <Tooltip
          formatter={(value) => formatEUR(Number(value))}
          labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName ?? ""}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="Budget HT" fill={isDark ? BUDGET_COLOR.dark : BUDGET_COLOR.light} radius={[4, 4, 0, 0]} />
        <Bar dataKey="Réalisé HT" fill={isDark ? REALIZED_COLOR.dark : REALIZED_COLOR.light} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
