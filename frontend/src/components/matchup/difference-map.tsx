import { useState } from 'react'
import { useMatchup } from '@/api/generated'
import type { CellDiff } from '@/api/generated'
import { Block, Note, Seg } from '@/components/shared/layout'
import { MapLayers } from '@/components/map/map-layers'
import type { LayerCell } from '@/lib/map/shapes'
import { cellToUv } from '@/lib/map/layer'
import { ok } from '@/lib/query/api'
import { mapTitle } from '@/lib/text/format'

type DifferenceMapProps = {
  team: string
  opponent: string
  map: string
  window?: string
  names: [string, string]
}

const SIDES = [
  ['attacker', 'Attack'],
  ['defender', 'Defense'],
] as const

const cellsOf = (rows: CellDiff[], pick: 'them' | 'us'): LayerCell[] =>
  rows.map((r) => ({ ...cellToUv(r.cell), count: r[pick].count }))

export function DifferenceMap({ team, opponent, map, window, names }: DifferenceMapProps) {
  const [side, setSide] = useState<(typeof SIDES)[number][0]>('defender')
  const q = useMatchup(team, { opponent, window, map })
  const rows = (ok(q.data)?.difference ?? []).filter((r) => r.side === side)
  const first = rows[0]
  return (
    <Block
      title={`Where do ${names[0]} and ${names[1]} cast on ${mapTitle(map)}?`}
      sub="Rounds with a cast of any ability in a cell, each team over its own rounds on that side. No verdict"
      className="mt-4"
    >
      <Seg label="Side" value={side} options={SIDES} onChange={setSide} />
      {first ? (
        <MapLayers
          map={map}
          className="mt-3"
          difference={{
            them: cellsOf(rows, 'them'),
            themTotal: first.them.total,
            us: cellsOf(rows, 'us'),
            usTotal: first.us.total,
          }}
        />
      ) : (
        q.data && <Note>No cast cells for both teams on this map and side.</Note>
      )}
    </Block>
  )
}
