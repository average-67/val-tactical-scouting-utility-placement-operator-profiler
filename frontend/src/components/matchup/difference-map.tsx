import { useState } from 'react'
import { useMatchup } from '@/api/generated'
import type { CellDiff } from '@/api/generated'
import { Block, Note, Seg } from '@/components/shared/layout'
import type { MapPoint } from '@/components/map/map-view'
import { MapView } from '@/components/map/map-view'
import { Share } from '@/components/shared/share'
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

// The gap of the two teams' shares of rounds with a cast there, in the colour of the team ahead.
export const gapPoint = (r: CellDiff): MapPoint => {
  const [t, o] = [
    r.them.total ? r.them.count / r.them.total : 0,
    r.us.total ? r.us.count / r.us.total : 0,
  ]
  return {
    id: String(r.cell),
    ...cellToUv(r.cell),
    weight: Math.abs(t - o),
    colour: t >= o ? 'var(--chart-1)' : 'var(--chart-2)',
    label: r.callout,
    value: (
      <>
        Them <Share share={r.them} unit="rounds" />; us <Share share={r.us} unit="rounds" />
      </>
    ),
  }
}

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
        <MapView
          map={map}
          className="mt-3"
          unit="rounds"
          limit={8}
          points={rows.map(gapPoint).filter((p) => p.weight > 0)}
          hint={
            <>
              {' '}
              <span aria-hidden className="mr-1 inline-block size-2 bg-chart-1" />
              more common for them,{' '}
              <span aria-hidden className="mr-1 inline-block size-2 bg-chart-2" />
              more common for us.
            </>
          }
        />
      ) : (
        q.data && <Note>No cast cells for both teams on this map and side.</Note>
      )}
    </Block>
  )
}
