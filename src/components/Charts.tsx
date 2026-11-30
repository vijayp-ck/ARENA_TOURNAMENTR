import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ReportRow } from '@/types/domain'

const colors = ['#22d3ee', '#8b5cf6', '#a3e635', '#fb7185', '#f59e0b']

export function ReportBarChart({ data, title }: { data: ReportRow[]; title: string }) {
  return (
    <div className="rounded-2xl border border-arena-line bg-arena-panel p-5">
      <h3 className="mb-4 font-display text-base font-semibold text-white">{title}</h3>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
            <CartesianGrid stroke="#263253" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: '#8c9ab8', fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fill: '#8c9ab8', fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ background: '#10162a', border: '1px solid #263253', borderRadius: 12 }} />
            <Bar dataKey="value" fill="#22d3ee" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export function ReportPieChart({ data, title }: { data: ReportRow[]; title: string }) {
  return (
    <div className="rounded-2xl border border-arena-line bg-arena-panel p-5">
      <h3 className="mb-4 font-display text-base font-semibold text-white">{title}</h3>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="label" innerRadius={55} outerRadius={90} paddingAngle={3}>
              {data.map((row, index) => (
                <Cell key={row.label} fill={colors[index % colors.length] ?? '#22d3ee'} />
              ))}
            </Pie>
            <Tooltip contentStyle={{ background: '#10162a', border: '1px solid #263253', borderRadius: 12 }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
