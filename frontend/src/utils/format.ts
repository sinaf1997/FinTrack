export const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount)

export const formatAmount = (
  amount: number,
  currency: string,
  options: { fixedDecimals?: boolean } = {},
) =>
  `${new Intl.NumberFormat(undefined, {
    minimumFractionDigits: options.fixedDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount)} ${currency}`

export const formatCompact = (amount: number) =>
  new Intl.NumberFormat(undefined, {
    notation: 'compact',
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace(/\s/g, '')
    .toLowerCase()

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export const formatDateParts = (iso: string) => {
  const date = new Date(iso)
  return {
    date: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
    time: date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

// Value for <input type="datetime-local"> in the user's local time
export const toLocalInputValue = (value: string | Date = new Date()) => {
  const d = typeof value === 'string' ? new Date(value) : value
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// Local day boundaries as ISO strings, from a yyyy-mm-dd date input
export const startOfDayISO = (date: string) => new Date(`${date}T00:00:00`).toISOString()
export const endOfDayISO = (date: string) => new Date(`${date}T23:59:59.999`).toISOString()

export const isValidAmount = (value: string) =>
  /^\d+(\.\d{1,2})?$/.test(value.trim()) && Number(value) > 0