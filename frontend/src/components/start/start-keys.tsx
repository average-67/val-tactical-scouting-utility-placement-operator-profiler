import { type SheetMap, useSheet } from '@/api/generated'
import { keyCards } from '@/components/report/sheet/key-art'
import { usePlanKeys } from '@/hooks/data/use-plan-keys'
import { ok } from '@/lib/query/api'
import { KeyTiles } from './key-tiles'

const NO_MAPS: SheetMap[] = []

type StartKeysProps = { team: string; window: string; vs?: string }

export function StartKeys({ team, window, vs }: StartKeysProps) {
  const maps = ok(useSheet(team, { opponent: vs, window }).data)?.maps ?? NO_MAPS
  const keys = usePlanKeys(team, maps, window)
  return <KeyTiles team={team} window={window} vs={vs} keys={keyCards(keys)} />
}
