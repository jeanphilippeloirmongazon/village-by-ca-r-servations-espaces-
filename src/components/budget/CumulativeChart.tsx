"use client";

import { Area, AreaChart, CartesianGrid, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CumulativePoint } from "@/lib/budget/aggregate";
import { formatEUR } from "@/lib/budget/format";
import { usePrefersDark } from "@/lib/budget/use-prefers-dark";

const REALIZED_COLOR = { light: "#2a78d6", dark: "#3987e5" };
const THEORETICAL_COLOR = { light: "#898781", dark: "#898781" };

export default function CumulativeChart({ data }: { data: CumulativePoint[] }) {
  const isDark = usePrefersDark();
  const gridColor = isDark ? "#2c2c2a" : "#e1e0d9";
  const inkColor = isDark ? "#c3c2b7" : "#52514e";
  const realizedColor = isDark ? REALIZED_COLOR.dark : REALIZED_COLOR.light;

  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: inkColor }} />
        <YAxis tick={{ fontSize: 11, fill: inkColor }} tickFormatter={(v) => formatEUR(v)} width={70} />
        <Tooltip formatter={(value) => formatEUR(Number(value))} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Area
          type="monotone"
          dataKey="realizedCumulative"
          name="Réalisé cumulé HT"
          stroke={realizedColor}
          fill={realizedColor}
          fillOpacity={0.15}
          strokeWidth={2}
        />
        <Line
          type="monotone"
          dataKey="theoreticalCumulative"
          name="Rythme théorique du budget"
          stroke={isDark ? THEORETICAL_COLOR.dark : THEORETICAL_COLOR.light}
          strokeDasharray="5 4"
          strokeWidth={2}
          dot={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
