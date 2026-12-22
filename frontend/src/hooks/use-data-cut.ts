import { useHealth } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { dataCut } from '@/lib/text/notices'

export function useDataCut() {
  const cut = ok(useHealth({ query: { staleTime: Infinity } }).data)
  return cut ? dataCut(cut) : null
}
