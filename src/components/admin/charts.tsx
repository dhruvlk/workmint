"use client";

import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const tooltipStyle = {
  background: "var(--bg-elevated)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--ink)",
  boxShadow: "var(--shadow-lg)",
};
const tick = { fill: "var(--muted)", fontSize: 11 };

export function TrafficChart({ data }: { data: { day: string; views: number; visitors: number }[] }) {
  const fmt = (d: string) => new Date(String(d).slice(0, 10) + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return (
    <div className="h-72 w-full" role="img" aria-label="Daily page views and unique visitors">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="0" vertical={false} />
          <XAxis dataKey="day" tickFormatter={fmt} tick={tick} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} width={48} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => fmt(String(l))} cursor={{ stroke: "var(--border-strong)", strokeWidth: 1 }} />
          <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: "var(--muted)", paddingTop: 8 }} />
          <Line type="monotone" dataKey="views" name="Page views" stroke="var(--chart-1)" strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)" }} />
          <Line type="monotone" dataKey="visitors" name="Unique visitors" stroke="var(--chart-2)" strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)" }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HBarChart({ data, label }: { data: { name: string; value: number }[]; label: string }) {
  return (
    <div style={{ height: Math.max(160, data.length * 36) }} className="w-full" role="img" aria-label={label}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }} barCategoryGap={8}>
          <CartesianGrid stroke="var(--border)" horizontal={false} />
          <XAxis type="number" tick={tick} axisLine={false} tickLine={false} allowDecimals={false} />
          <YAxis type="category" dataKey="name" tick={tick} axisLine={false} tickLine={false} width={160} tickFormatter={(v: string) => (v.length > 24 ? `${v.slice(0, 23)}…` : v)} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--surface-muted)" }} />
          <Bar dataKey="value" name={label} fill="var(--chart-1)" radius={[0, 4, 4, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
