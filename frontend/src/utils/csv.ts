import Papa from 'papaparse'

export interface CsvParseResult {
  headers: string[]
  rows: Record<string, string>[]
}

export const parseCsvText = (text: string): CsvParseResult => {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
  })
  if (parsed.errors.length > 0) {
    throw new Error(parsed.errors[0].message)
  }
  return { headers: parsed.meta.fields ?? [], rows: parsed.data }
}

export const autoGuess = (headers: string[], names: string[]) =>
  headers.find((header) => names.some((name) => header.toLowerCase().includes(name))) ?? ''

export const parseDateByFormat = (value: string, format: 'auto' | 'ymd' | 'dmy' | 'mdy', timeValue = ''): string | null => {
  const text = value.trim()
  let year = 0
  let month = 0
  let day = 0
  const parts = text.match(/^(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})(?:[T\s].*)?$/)
  if (format === 'ymd' && parts) {
    year = Number(parts[1]); month = Number(parts[2]); day = Number(parts[3])
  } else if ((format === 'dmy' || format === 'mdy') && parts) {
    if (format === 'dmy') { day = Number(parts[1]); month = Number(parts[2]); year = Number(parts[3]) }
    else { month = Number(parts[1]); day = Number(parts[2]); year = Number(parts[3]) }
  } else if (format === 'auto') {
    const iso = new Date(text)
    if (!Number.isNaN(iso.getTime())) return iso.toISOString()
  }
  if (!year || year < 100) year = year < 100 ? 2000 + year : year
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  let hour = 0
  let minute = 0
  if (timeValue.trim()) {
    const match = timeValue.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i)
    if (match) {
      hour = Number(match[1]); minute = Number(match[2])
      if (/pm/i.test(match[3] ?? '') && hour < 12) hour += 12
      if (/am/i.test(match[3] ?? '') && hour === 12) hour = 0
    }
  }
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}
