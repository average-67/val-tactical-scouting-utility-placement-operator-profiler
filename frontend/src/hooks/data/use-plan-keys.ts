import { type SheetMap, useMapsOperator, useOverview } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { planKeys } from '@/lib/report/keys'
import { sheetPicks } from '@/lib/report/sheet-picks'

export function usePlanKeys(team: string, maps: SheetMap[], window?: string) {
  const picks = sheetPicks(maps)
  const map = picks.operator?.map
  const timing = useMapsOperator(team, { map: map ?? '', window }, { query: { enabled: !!map } })
  const records = ok(useOverview(team, { window }).data)?.maps
  return planKeys({ maps, picks, records, timing: ok(timing.data) })
}
