import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatAmount, formatCompact } from '../../utils/format'

export default function MonthlyHistoryChart({ data, currency }: { data: Array<{ month: string; income: number; expenses: number }>; currency: string }) {
  const chartData = data.map((item) => ({ ...item, label: new Date(`${item.month}-01T12:00:00`).toLocaleDateString(undefined, { month: 'short' }) }))
  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData}>
          <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 5" />
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} tickFormatter={formatCompact} />
          <Tooltip formatter={(value, name) => [formatAmount(Number(value), currency), name === 'income' ? 'Income' : 'Expenses']} contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }} />
          <Bar dataKey="income" fill="#10B981" radius={[4, 4, 0, 0]} />
          <Bar dataKey="expenses" fill="#EF4444" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
