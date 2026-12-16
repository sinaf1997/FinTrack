import client from './client'
import type { AnalyticsOverview } from '../types/analytics'

export const getOverview = async (month: string): Promise<AnalyticsOverview> =>
  (
    await client.get<AnalyticsOverview>('/analytics/overview', {
      params: {
        month,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    })
  ).data
