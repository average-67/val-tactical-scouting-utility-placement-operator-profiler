import type { Rate } from '@/api/generated'
import { mapTitle } from '@/lib/format'
import { sumRate } from './dash'

export function publishedTotals(rows: { map: string; maps: Rate; rounds: Rate }[], scopeMaps: number) {
  const hidden = rows.filter((m) => m.maps.hidden)
  const maps = sumRate(rows.map((m) => m.maps), 'maps')
  const left = scopeMaps - maps.n
  const note =
    hidden.length > 0
      ? `Leaves out ${hidden.map((m) => mapTitle(m.map)).join(' and ')}${left > 0 ? ` (${left} of ${scopeMaps} maps)` : ''}: the privacy floor hides their counts`
      : undefined
  return { maps, rounds: sumRate(rows.map((m) => m.rounds), 'rounds'), note, suffix: hidden.length > 0 ? ', published maps' : '' }
}
