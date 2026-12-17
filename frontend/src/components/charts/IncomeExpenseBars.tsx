import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatAmount, formatCompact } from '../../utils/format'

export interface IncomeExpenseBarPoint {
  label: string
  income: number
  expenses: number
}

interface IncomeExpenseBarsProps {
  data: IncomeExpenseBarPoint[]
  currency: string
  selectedLabel?: string
}

export default function IncomeExpenseBars({ data, currency, selectedLabel }: IncomeExpenseBarsProps) {
  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 6, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 5" />
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} tickFormatter={formatCompact} />
          <Tooltip formatter={(value, name) => [formatAmount(Number(value), currency, { fixedDecimals: true }), name === 'income' ? 'Income' : 'Expenses']} contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 11, paddingTop: 4 }} />
          <Bar dataKey="income" name="Income" fill="#10B981" radius={[4, 4, 0, 0]}>
            {data.map((point) => <Cell key={point.label} fillOpacity={selectedLabel && point.label !== selectedLabel ? 0.6 : 1} />)}
          </Bar>
          <Bar dataKey="expenses" name="Expenses" fill="#EF4444" radius={[4, 4, 0, 0]}>
            {data.map((point) => <Cell key={point.label} fillOpacity={selectedLabel && point.label !== selectedLabel ? 0.6 : 1} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
