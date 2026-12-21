import { useHealth } from '@/api/generated'
import { ok } from '@/lib/query/api'

export function useDataCut() {
  const cut = ok(useHealth({ query: { staleTime: Infinity } }).data)
  if (!cut) return null
  return cut.status === 'ok'
    ? `Data up to ${cut.data_cut.replace(' - ', ' ')}: ${cut.played.toLocaleString('en-US')} maps, ${cut.teams.toLocaleString('en-US')} teams${cut.export_version ? `, export ${cut.export_version}` : ''}.`
    : 'No data loaded.'
}
