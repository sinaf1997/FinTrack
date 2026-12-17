import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatAmount, formatCompact } from '../../utils/format'

export interface SpendingPoint {
  label: string
  value: number
  tooltipLabel: string
}

interface SpendingLineChartProps {
  data: SpendingPoint[]
  currency: string
  period: 'daily' | 'weekly' | 'monthly'
}

export default function SpendingLineChart({ data, currency, period }: SpendingLineChartProps) {
  const ticks = period === 'daily'
    ? data.filter((_, index) => index % 4 === 0).map((point) => point.label)
    : undefined
  const labelFor = (label: unknown) =>
    data.find((point) => point.label === String(label))?.tooltipLabel ?? String(label)

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 5" />
          <XAxis
            dataKey="label"
            ticks={ticks}
            interval={period === 'daily' ? 0 : 'preserveStartEnd'}
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#94A3B8', fontSize: 10 }}
            dy={8}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#94A3B8', fontSize: 10 }}
            tickFormatter={formatCompact}
            width={40}
          />
          <Tooltip
            labelFormatter={labelFor}
            formatter={(value) => [formatAmount(Number(value), currency, { fixedDecimals: true }), 'Spent']}
            contentStyle={{
              borderRadius: 12,
              borderColor: '#E2E8F0',
              boxShadow: '0 8px 24px rgba(15, 23, 42, .08)',
              fontSize: 12,
            }}
          />
          <Line
            type="monotone"
            dataKey="value"
            stroke="#EF4444"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
