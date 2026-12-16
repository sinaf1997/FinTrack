import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { CashFlowDay } from '../../types/analytics'
import { formatAmount, formatCompact } from '../../utils/format'

interface CashFlowChartProps {
  data: CashFlowDay[]
  currency: string
}

export default function CashFlowChart({ data, currency }: CashFlowChartProps) {
  const days = data.length
  const ticks = [1, 6, 11, 16, 21, 26, 31].filter((day) => day <= days)

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 4, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="cashFlowIncomeFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 5" />
          <XAxis
            dataKey="day"
            ticks={ticks}
            tickFormatter={(day: number) => String(day).padStart(2, '0')}
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#94A3B8', fontSize: 11 }}
            dy={8}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#94A3B8', fontSize: 11 }}
            tickFormatter={formatCompact}
            width={42}
          />
          <Tooltip
            labelFormatter={(day) => `Day ${String(day).padStart(2, '0')}`}
            formatter={(value, name) => [
              formatAmount(Number(value), currency),
              name === 'income' ? 'Income' : 'Expenses',
            ]}
            contentStyle={{
              borderRadius: 12,
              borderColor: '#E2E8F0',
              boxShadow: '0 8px 24px rgba(15, 23, 42, .08)',
              fontSize: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="income"
            stroke="#10B981"
            strokeWidth={2.5}
            fill="url(#cashFlowIncomeFill)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
          <Line
            type="monotone"
            dataKey="expenses"
            stroke="#EF4444"
            strokeWidth={1.8}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
