import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef } from 'react'
import {
  currentPeriodValue,
  formatPeriodLabel,
  isCurrentPeriod,
  shiftByDay,
  shiftByMonth,
  shiftByWeek,
  type ReportPeriod,
} from '../../utils/period'

interface PeriodNavigatorProps {
  period: ReportPeriod
  value: string
  onChange: (value: string) => void
}

export default function PeriodNavigator({ period, value, onChange }: PeriodNavigatorProps) {
  const pickerRef = useRef<HTMLInputElement>(null)
  const current = isCurrentPeriod(period, value)
  const currentValue = currentPeriodValue(period)
  const shift = (amount: number) => {
    if (period === 'daily') onChange(shiftByDay(value, amount))
    else if (period === 'weekly') onChange(shiftByWeek(value, amount))
    else onChange(shiftByMonth(value, amount))
  }
  return (
    <div className="flex items-center gap-1">
      <div className="relative flex h-9 items-center rounded-xl border border-border bg-card px-1">
        <button
          type="button"
          aria-label={`Previous ${period}`}
          onClick={() => shift(-1)}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          onClick={() => {
            const picker = pickerRef.current
            if (!picker) return
            if (typeof picker.showPicker === 'function') picker.showPicker()
            else picker.click()
          }}
          className="min-w-[136px] px-2 text-center text-sm font-medium text-foreground"
          aria-label="Choose report period"
        >
          {formatPeriodLabel(period, value)}
        </button>
        <input
          ref={pickerRef}
          type={period === 'monthly' ? 'month' : 'date'}
          value={period === 'monthly' ? value : value}
          max={period === 'monthly' ? currentValue : currentValue}
          aria-label="Choose report period"
          tabIndex={-1}
          onChange={(event) => {
            if (event.target.value) onChange(period === 'monthly' ? event.target.value : event.target.value)
          }}
          className="pointer-events-none absolute left-1/2 top-1/2 size-px -translate-x-1/2 -translate-y-1/2 opacity-0"
        />
        <button
          type="button"
          aria-label={`Next ${period}`}
          disabled={current}
          onClick={() => shift(1)}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight size={16} />
        </button>
      </div>
      {!current && (
        <button
          type="button"
          onClick={() => onChange(currentValue)}
          className="whitespace-nowrap px-2 text-xs font-semibold text-primary hover:underline"
        >
          {period === 'daily' ? 'Today' : period === 'weekly' ? 'This week' : 'This month'}
        </button>
      )}
    </div>
  )
}
