export type ReportPeriod = 'daily' | 'weekly' | 'monthly'

export const toDateKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export const todayKey = (now = new Date()) => toDateKey(now)

export const currentPeriodValue = (period: ReportPeriod, now = new Date()) =>
  period === 'monthly' ? todayKey(now).slice(0, 7) : todayKey(now)

export const shiftByDay = (dateKey: string, days: number) => {
  const date = new Date(`${dateKey}T12:00:00`)
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

export const startOfWeek = (dateKey: string) => {
  const date = new Date(`${dateKey}T12:00:00`)
  const offset = (date.getDay() + 6) % 7
  date.setDate(date.getDate() - offset)
  return toDateKey(date)
}

export const endOfWeek = (dateKey: string) => shiftByDay(startOfWeek(dateKey), 6)

export const shiftByWeek = (dateKey: string, weeks: number) =>
  shiftByDay(dateKey, weeks * 7)

export const shiftByMonth = (monthKey: string, months: number) => {
  const [year, month] = monthKey.split('-').map(Number)
  const shifted = new Date(year, month - 1 + months, 1)
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}`
}

const dateFromKey = (key: string) => new Date(`${key}T12:00:00`)

export const formatPeriodLabel = (period: ReportPeriod, value: string) => {
  if (period === 'monthly') {
    return new Date(`${value}-01T12:00:00`).toLocaleDateString('en-GB', {
      month: 'short',
      year: 'numeric',
    })
  }
  if (period === 'daily') {
    return dateFromKey(value).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const start = startOfWeek(value)
  const end = endOfWeek(value)
  const startDate = dateFromKey(start)
  const endDate = dateFromKey(end)
  const sameMonth = start.slice(0, 7) === end.slice(0, 7)
  return sameMonth
    ? `${startDate.toLocaleDateString('en-GB', { day: 'numeric' })} – ${endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
    : `${startDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} – ${endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
}

export const isCurrentPeriod = (period: ReportPeriod, value: string, now = new Date()) => {
  const current = currentPeriodValue(period, now)
  if (period === 'monthly') return value === current
  if (period === 'daily') return value === current
  return startOfWeek(value) === startOfWeek(current)
}

export const pickerInputValue = (period: ReportPeriod, value: string) =>
  period === 'monthly' ? `${value}-01` : value
