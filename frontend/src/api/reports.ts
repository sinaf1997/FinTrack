import client from './client'
import type { DailyReport, MonthlyReport, WeeklyReport } from '../types/reports'

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export const getDailyReport = (date: string) =>
  client.get<DailyReport>('/reports/daily', { params: { date, tz: tz() } }).then((r) => r.data)

export const getWeeklyReport = (date: string) =>
  client.get<WeeklyReport>('/reports/weekly', { params: { date, tz: tz() } }).then((r) => r.data)

export const getMonthlyReport = (month: string) =>
  client.get<MonthlyReport>('/reports/monthly', { params: { month, tz: tz() } }).then((r) => r.data)

export const exportReport = (
  period: 'daily' | 'weekly' | 'monthly',
  periodValue: string,
) =>
  client.get<Blob>('/reports/export', {
    params: period === 'monthly'
      ? { period, month: periodValue, tz: tz() }
      : { period, date: periodValue, tz: tz() },
    responseType: 'blob',
  }).then((r) => r.data)
