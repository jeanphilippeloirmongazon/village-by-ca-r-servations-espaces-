"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthlyTotal } from "@/lib/budget/aggregate";
import { formatEUR } from "@/lib/budget/format";
import { usePrefersDark } from "@/lib/budget/use-prefers-dark";

const LINE_COLOR = { light: "#2a78d6", dark: "#3987e5" };

export default function MonthlyConsumptionChart({ data }: { data: MonthlyTotal[] }) {
  const isDark = usePrefersDark();
  const gridColor = isDark ? "#2c2c2a" : "#e1e0d9";
  const inkColor = isDark ? "#c3c2b7" : "#52514e";

  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: inkColor }} />
        <YAxis tick={{ fontSize: 11, fill: inkColor }} tickFormatter={(v) => formatEUR(v)} width={70} />
        <Tooltip formatter={(value) => formatEUR(Number(value))} />
        <Line
          type="monotone"
          dataKey="amountHT"
          name="Réalisé HT"
          stroke={isDark ? LINE_COLOR.dark : LINE_COLOR.light}
          strokeWidth={2}
          dot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
