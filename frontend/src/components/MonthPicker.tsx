import { ChevronLeft, ChevronRight } from 'lucide-react'

export const currentMonthValue = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

export const shiftMonth = (month: string, offset: number) => {
  const [year, monthNumber] = month.split('-').map(Number)
  const shifted = new Date(year, monthNumber - 1 + offset, 1)
  return currentMonthValue(shifted)
}

export const monthLabel = (month: string) =>
  new Date(`${month}-01T12:00:00`).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })

interface MonthPickerProps {
  value: string
  onChange: (month: string) => void
}

export default function MonthPicker({ value, onChange }: MonthPickerProps) {
  const currentMonth = currentMonthValue()

  return (
    <div className="flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-2 shadow-sm">
      <button
        type="button"
        aria-label="Previous month"
        onClick={() => onChange(shiftMonth(value, -1))}
        className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <ChevronLeft size={16} />
      </button>
      <span className="min-w-[128px] text-center text-xs font-medium text-foreground">
        {monthLabel(value)}
      </span>
      <button
        type="button"
        aria-label="Next month"
        disabled={value >= currentMonth}
        onClick={() => onChange(shiftMonth(value, 1))}
        className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  )
}
