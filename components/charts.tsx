'use client'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { inr } from '@/lib/utils'

const axis = { fontSize: 11, fill: '#4b6b5a' }
const tip = { contentStyle: { borderRadius: 12, border: '1px solid #e9dcc5', fontSize: 12 }, formatter: (v: any) => inr(Number(v)) }

export function SalesArea({ data, x = 'day', y = 'sales', h = 240 }: { data: any[]; x?: string; y?: string; h?: number }) {
  return (
    <ResponsiveContainer width="100%" height={h}>
      <AreaChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#f2711c" stopOpacity=".35" /><stop offset="1" stopColor="#f2711c" stopOpacity="0" /></linearGradient>
        </defs>
        <CartesianGrid stroke="#efe5d4" vertical={false} />
        <XAxis dataKey={x} tick={axis} axisLine={false} tickLine={false} />
        <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => (v >= 1000 ? Math.round(v / 1000) + 'k' : v)} />
        <Tooltip {...tip} />
        <Area type="monotone" dataKey={y} stroke="#f2711c" strokeWidth={2.5} fill="url(#ga)" />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function Bars({ data, x, y, h = 240, color = '#1c4d36', money = true, horizontal = false }: { data: any[]; x: string; y: string; h?: number; color?: string; money?: boolean; horizontal?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ left: horizontal ? 10 : -10, right: 8, top: 8 }}>
        <CartesianGrid stroke="#efe5d4" vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tick={axis} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey={x} tick={axis} width={120} axisLine={false} tickLine={false} />
          </>
        ) : (
          <>
            <XAxis dataKey={x} tick={axis} axisLine={false} tickLine={false} />
            <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => (v >= 1000 ? Math.round(v / 1000) + 'k' : v)} />
          </>
        )}
        <Tooltip {...tip} formatter={(v: any) => (money ? inr(Number(v)) : v)} />
        <Bar dataKey={y} fill={color} radius={horizontal ? [0, 8, 8, 0] : [8, 8, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function Donut({ data, h = 240 }: { data: { name: string; value: number; color?: string }[]; h?: number }) {
  const palette = ['#1c4d36', '#f2711c', '#c99a2e', '#2f7d58', '#7c3aed', '#0891b2', '#dc2626']
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <div className="flex items-center gap-4">
      <div className="h-[200px] w-[200px] shrink-0">
        <ResponsiveContainer width="100%" height={h > 200 ? 200 : h}>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={58} outerRadius={90} paddingAngle={2} stroke="none">
              {data.map((d, i) => <Cell key={i} fill={d.color || palette[i % palette.length]} />)}
            </Pie>
            <Tooltip {...tip} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        {data.map((d, i) => (
          <div key={d.name} className="flex items-center gap-2 text-sm">
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: d.color || palette[i % palette.length] }} />
            <span className="truncate">{d.name}</span>
            <span className="ml-auto font-semibold">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}
