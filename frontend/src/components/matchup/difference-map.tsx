import { useState } from 'react'
import { useMatchup } from '@/api/generated'
import type { CellDiff } from '@/api/generated'
import { PairBars } from '@/components/shared/bars'
import { Note } from '@/components/shared/layout'
import type { MapPoint } from '@/components/map/map-view'
import { MapView } from '@/components/map/map-view'
import { Share } from '@/components/shared/share'
import { cellToUv } from '@/lib/map/layer'
import { ok } from '@/lib/query/api'
import { tellApart } from '@/lib/text/format'
import type { SIDES } from './matchup-data'

type DifferenceMapProps = {
  team: string
  opponent: string
  map: string
  window?: string
  names: [string, string]
  side: (typeof SIDES)[number][0]
}

const SHOWN = 8

const gapPoint = (r: CellDiff, names: [string, string]): MapPoint => {
  const [t, o] = [
    r.team.total ? r.team.count / r.team.total : 0,
    r.opponent.total ? r.opponent.count / r.opponent.total : 0,
  ]
  return {
    id: String(r.cell),
    ...cellToUv(r.cell),
    weight: Math.abs(t - o),
    colour: t >= o ? 'var(--chart-1)' : 'var(--chart-2)',
    label: r.callout,
    value: (
      <>
        {names[0]}: <Share share={r.team} unit="rounds" percent />
        <br />
        {names[1]}: <Share share={r.opponent} unit="rounds" percent />
      </>
    ),
  }
}

export function DifferenceMap({ team, opponent, map, window, names, side }: DifferenceMapProps) {
  const [hover, setHover] = useState<string>()
  const q = useMatchup(team, { opponent, window, map })
  const rows = (ok(q.data)?.difference ?? [])
    .filter((r) => r.side === side)
    .map((r) => ({ r, p: gapPoint(r, names) }))
    .filter((x) => x.p.weight > 0)
    .sort((a, b) => b.p.weight - a.p.weight)
    .slice(0, SHOWN)
  const told = tellApart(rows.map((x) => x.r.callout))
  const marks = rows.map((x, i) => ({ ...x.p, label: told[i] }))
  return (
    <>
      {rows.length === 0 && q.data && (
        <Note>No spot where both teams cast on this map and side.</Note>
      )}
      {rows.length > 0 && (
        <div className="grid items-start gap-(--g) @3xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <MapView
            map={map}
            unit="rounds"
            limit={SHOWN}
            quiet
            hover={hover}
            onHover={setHover}
            points={marks}
          />
          <div className="min-w-0">
            <PairBars
              names={names}
              hl={hover}
              onHover={setHover}
              items={rows.map(({ r, p }, i) => ({
                key: p.id,
                label: told[i],
                a: r.team,
                b: r.opponent,
              }))}
            />
          </div>
        </div>
      )}
    </>
  )
}
