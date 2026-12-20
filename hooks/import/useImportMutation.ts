import type { ImportSummary, ColumnMapping } from '@/lib/import/types'
import { useMutation } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

interface ImportData {
  webSlug: string
  webId: number
  columnMapping: ColumnMapping
  rows: Record<string, string>[]
}

interface ImportResponse {
  success: boolean
  summary: ImportSummary
}

function importListings(data: ImportData) {
  return apiFetch<ImportResponse>(
    `/api/listings/import?web=${encodeURIComponent(data.webSlug)}`,
    {
      method: 'POST',
      json: {
        webId: data.webId,
        columnMapping: data.columnMapping,
        rows: data.rows,
      },
    },
  )
}

export function useImportMutation() {
  return useMutation({
    mutationFn: importListings,
  })
}
