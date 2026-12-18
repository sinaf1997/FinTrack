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
import { formatAmount, formatCompact, formatDateLabel } from '../../utils/format'

interface CashFlowChartProps {
  data: CashFlowDay[]
  currency: string
}

export default function CashFlowChart({ data, currency }: CashFlowChartProps) {
  const dateByDay = new Map(data.map((item) => [item.day, item.date]))
  const ticks = data
    .filter((_, index) => index % 5 === 0 || index === data.length - 1)
    .map((item) => item.day)
  const activityDot = (color: string) =>
    (props: { cx?: number; cy?: number; value?: number }) =>
      props.value !== undefined && props.value > 0 && props.cx !== undefined && props.cy !== undefined
        ? <circle cx={props.cx} cy={props.cy} r={2.5} fill={color} stroke="white" strokeWidth={1} />
        : null

  return (
    <div className="h-[260px] w-full min-w-0">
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
            tickFormatter={(day: number) => {
              const date = dateByDay.get(Number(day))
              return date ? formatDateLabel(date, 'short') : String(day)
            }}
            minTickGap={20}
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
            labelFormatter={(day) => {
              const date = dateByDay.get(Number(day))
              return date ? formatDateLabel(date, 'long') : String(day)
            }}
            cursor={{ stroke: '#94A3B8', strokeWidth: 1 }}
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
            dot={activityDot('#10B981')}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
          <Line
            type="monotone"
            dataKey="expenses"
            stroke="#EF4444"
            strokeWidth={1.8}
            dot={activityDot('#EF4444')}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
