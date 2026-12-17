import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts'
import { formatAmount, formatCompact } from '../../utils/format'

interface HourlyChartProps {
  data: Array<{ hour: number; expenses: number }>
  peakHour: number | null
  currency: string
}

export default function HourlyChart({ data, peakHour, currency }: HourlyChartProps) {
  const hourLabel = (hour: number) => {
    if (hour === 0) return '12a'
    if (hour === 12) return '12p'
    return hour > 12 ? `${hour - 12}p` : `${hour}a`
  }
  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 4, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 5" />
          <XAxis dataKey="hour" ticks={[0, 3, 6, 9, 12, 15, 18, 21]} tickFormatter={hourLabel} axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} tickFormatter={formatCompact} />
          <Tooltip
            labelFormatter={(hour) => hourLabel(Number(hour))}
            formatter={(value) => [formatAmount(Number(value), currency), 'Spent']}
            contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
          />
          <Bar dataKey="expenses" radius={[5, 5, 0, 0]}>
            {data.map((item) => (
              <Cell key={item.hour} fill={item.hour === peakHour && item.expenses > 0 ? '#047857' : '#86EFAC'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
