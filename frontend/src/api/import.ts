import client from './client'
import type { ImportPreviewRow, ImportRow } from '../types/import'

export const previewImport = (rows: ImportRow[]) =>
  client.post<{ rows: ImportPreviewRow[] }>('/import/preview', {
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    rows,
  }).then((r) => r.data)

export const commitImport = (rows: ImportRow[]) =>
  client.post<{ imported: number; skipped: number }>('/import/commit', {
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    rows,
  }).then((r) => r.data)
