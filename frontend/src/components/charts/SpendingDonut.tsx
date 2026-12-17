import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { SpendingCategory } from '../../types/analytics'
import { formatAmount } from '../../utils/format'

const defaultPalette = ['#10B981', '#047857', '#6EE7B7', '#F59E0B', '#94A3B8', '#38BDF8']

interface SpendingDonutProps {
  categories: SpendingCategory[]
  total: number
  currency: string
  maxCategories?: number
  palette?: string[]
  showLegend?: boolean
  emptyMessage?: string
}

export default function SpendingDonut({
  categories,
  total,
  currency,
  maxCategories = 4,
  palette = defaultPalette,
  showLegend = true,
  emptyMessage = 'No spending this month yet.',
}: SpendingDonutProps) {
  const topCategories = categories.slice(0, maxCategories)
  const remaining = categories.slice(maxCategories).reduce((sum, item) => sum + item.total, 0)
  const chartData = [
    ...topCategories.map((item) => ({ name: item.name, total: item.total })),
    ...(remaining > 0 ? [{ name: 'Others', total: remaining }] : []),
  ]
  const legend = chartData.map((item, index) => ({
    ...item,
    color: palette[index % palette.length],
    percent: total > 0 ? Math.round((item.total / total) * 100) : 0,
  }))

  if (total <= 0 || chartData.length === 0) {
    return (
      <div className="flex h-[210px] items-center justify-center rounded-xl bg-background text-center text-sm text-muted-foreground">
        {emptyMessage}
      </div>
    )
  }

  return (
    <div>
      <div className="relative mx-auto h-[210px] w-full max-w-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="total"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="68%"
              outerRadius="88%"
              paddingAngle={3}
              stroke="none"
            >
              {chartData.map((item, index) => (
                <Cell key={item.name} fill={palette[index % palette.length]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value, name) => [formatAmount(Number(value), currency), name]}
              contentStyle={{
                borderRadius: 12,
                borderColor: '#E2E8F0',
                fontSize: 12,
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] text-muted-foreground">Total spent</span>
          <span className="mt-1 text-xl font-bold tracking-tight text-foreground">
            {formatAmount(total, currency).replace(` ${currency}`, '')}
          </span>
          <span className="mt-1 text-[10px] text-muted-foreground">{currency}</span>
        </div>
      </div>
      {showLegend && (
        <div className="mt-3 space-y-3">
          {legend.map((item) => (
            <div key={item.name} className="flex items-center gap-2 text-xs">
              <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{item.name}</span>
              <span className="font-semibold text-foreground">{item.percent}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export const getTopSpendingCategory = (categories: SpendingCategory[]) => categories[0]?.name
