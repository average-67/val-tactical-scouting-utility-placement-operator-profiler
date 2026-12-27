import { once } from '@/lib/query/query'
import { useHealth } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { dataCut } from '@/lib/text/notices'

export function useDataCut() {
  const cut = ok(useHealth(once).data)
  return cut ? dataCut(cut) : null
}
