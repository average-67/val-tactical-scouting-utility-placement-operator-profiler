import { useState } from 'react'
import { useMatchup } from '@/api/generated'
import type { CellDiff } from '@/api/generated'
import { PairBars } from '@/components/shared/bars'
import { Note, Seg } from '@/components/shared/layout'
import type { MapPoint } from '@/components/map/map-view'
import { MapView } from '@/components/map/map-view'
import { Share } from '@/components/shared/share'
import { cellToUv } from '@/lib/map/layer'
import { ok } from '@/lib/query/api'

type DifferenceMapProps = {
  team: string
  opponent: string
  map: string
  window?: string
  names: [string, string]
}

const SIDES = [
  ['attacker', 'Attack'],
  ['defender', 'Defence'],
] as const

const SHOWN = 8

// The gap of the two teams' shares of rounds with a cast there, in the colour of the team ahead.
export const gapPoint = (r: CellDiff, names: [string, string]): MapPoint => {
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
        {names[0]} <Share share={r.them} unit="rounds" />; {names[1]}{' '}
        <Share share={r.us} unit="rounds" />
      </>
    ),
  }
}

export function DifferenceMap({ team, opponent, map, window, names }: DifferenceMapProps) {
  const [side, setSide] = useState<(typeof SIDES)[number][0]>('defender')
  const [hover, setHover] = useState<string>()
  const q = useMatchup(team, { opponent, window, map })
  const rows = (ok(q.data)?.difference ?? [])
    .filter((r) => r.side === side)
    .map((r) => ({ r, p: gapPoint(r, names) }))
    .filter((x) => x.p.weight > 0)
    .sort((a, b) => b.p.weight - a.p.weight)
    .slice(0, SHOWN)
  return (
    <>
      <Seg label="Side" value={side} options={SIDES} onChange={setSide} />
      {rows.length === 0 && q.data && (
        <Note>No cast cells for both teams on this map and side.</Note>
      )}
      {rows.length > 0 && (
        <div className="mt-3 grid items-start gap-(--g) lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <MapView
            map={map}
            unit="rounds"
            limit={SHOWN}
            quiet
            hover={hover}
            onHover={setHover}
            points={rows.map((x) => x.p)}
          />
          <PairBars
            names={names}
            hl={hover}
            onHover={setHover}
            items={rows.map(({ r, p }) => ({
              key: p.id,
              label: r.callout,
              a: r.them,
              b: r.us,
            }))}
          />
        </div>
      )}
    </>
  )
}
