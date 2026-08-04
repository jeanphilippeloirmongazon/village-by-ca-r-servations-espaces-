"use client";

import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { CategorySynthesis } from "@/lib/budget/types";
import { categoryColor } from "@/lib/budget/colors";
import { formatEUR } from "@/lib/budget/format";
import { usePrefersDark } from "@/lib/budget/use-prefers-dark";

export default function CategoryBreakdownPie({ rows }: { rows: CategorySynthesis[] }) {
  const isDark = usePrefersDark();

  const data = rows
    .filter((row) => row.realizedHT > 0)
    .map((row, i) => ({ name: row.category.name, value: row.realizedHT, colorIndex: i }));

  if (data.length === 0) {
    return (
      <p className="flex h-[280px] items-center justify-center text-sm text-zinc-500 dark:text-zinc-400">
        Aucune dépense réalisée pour le moment.
      </p>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={2}
          label={({ percent }) => (percent && percent > 0.06 ? `${Math.round(percent * 100)}%` : "")}
          labelLine={false}
        >
          {data.map((entry) => (
            <Cell
              key={entry.name}
              fill={categoryColor(entry.colorIndex, isDark)}
              stroke={isDark ? "#1a1a19" : "#fcfcfb"}
              strokeWidth={2}
            />
          ))}
        </Pie>
        <Tooltip formatter={(value) => formatEUR(Number(value))} />
        <Legend wrapperStyle={{ fontSize: 12 }} layout="vertical" align="right" verticalAlign="middle" />
      </PieChart>
    </ResponsiveContainer>
  );
}
