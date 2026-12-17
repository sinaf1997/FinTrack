import type { SpendingCategory } from '../../types/analytics'
import { formatAmount } from '../../utils/format'
import SpendingDonut from '../charts/SpendingDonut'

export const CATEGORY_PALETTE = [
  '#10B981',
  '#047857',
  '#6EE7B7',
  '#F59E0B',
  '#94A3B8',
  '#38BDF8',
]

interface CategoryComparisonProps {
  categories: SpendingCategory[]
  total: number
  currency: string
}

export default function CategoryComparison({ categories, total, currency }: CategoryComparisonProps) {
  const topCategories = categories.slice(0, 6)
  const othersTotal = categories.slice(6).reduce((sum, item) => sum + item.total, 0)
  const items = [
    ...topCategories,
    ...(othersTotal > 0
      ? [{
          categoryId: null,
          name: 'Others',
          total: othersTotal,
          percent: total > 0 ? Math.round((othersTotal / total) * 100) : 0,
        }]
      : []),
  ].map((item) => ({
    ...item,
    percent: total > 0 ? Math.round((item.total / total) * 100) : 0,
  }))

  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <h2 className="text-base font-semibold text-foreground">Category comparison</h2>
      <p className="mt-1 text-xs text-muted-foreground">Where your money went</p>
      {total <= 0 || items.length === 0 ? (
        <div className="flex min-h-[260px] items-center justify-center text-sm text-muted-foreground">
          No spending in this period.
        </div>
      ) : (
        <div className="mt-3 grid items-center gap-5 md:grid-cols-2">
          <SpendingDonut
            categories={categories}
            total={total}
            currency={currency}
            maxCategories={6}
            palette={CATEGORY_PALETTE}
            showLegend={false}
            emptyMessage="No spending in this period."
          />
          <div className="space-y-3">
            {items.map((item, index) => (
              <div key={`${item.name}-${index}`} className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs">
                  <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: CATEGORY_PALETTE[index % CATEGORY_PALETTE.length] }} />
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{item.name}</span>
                  <span className="whitespace-nowrap font-medium text-foreground">{formatAmount(item.total, currency)}</span>
                  <span className="w-9 text-right text-muted-foreground">{item.percent}%</span>
                </div>
                <div className="ml-4 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(item.percent, 100)}%`,
                      backgroundColor: CATEGORY_PALETTE[index % CATEGORY_PALETTE.length],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  )
}
