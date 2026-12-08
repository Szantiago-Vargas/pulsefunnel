"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface FunnelStep {
  name: string;
  value: number;
}

const BAR_COLORS = ["#0f766e", "#2563eb", "#7c3aed"];

interface FunnelChartProps {
  data: FunnelStep[];
}

export function FunnelChart({ data }: FunnelChartProps) {
  const summary = data
    .map((step) => `${step.name}: ${step.value}`)
    .join(". ");

  return (
    <div
      className="h-80 w-full"
      role="img"
      aria-label={`Gráfico del embudo de conversión. ${summary}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
          <Tooltip
            formatter={(value) => [`${value ?? 0}`, "Cantidad"]}
            cursor={{ fill: "rgba(15, 23, 42, 0.06)" }}
          />
          <Bar dataKey="value" name="Cantidad" radius={[6, 6, 0, 0]}>
            {data.map((step, index) => (
              <Cell
                key={step.name}
                fill={BAR_COLORS[index % BAR_COLORS.length]}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
