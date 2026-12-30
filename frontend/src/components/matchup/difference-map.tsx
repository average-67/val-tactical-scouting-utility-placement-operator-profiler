import { useState } from 'react'
import { useMatchup } from '@/api/generated'
import type { CellDiff } from '@/api/generated'
import { PairBars } from '@/components/shared/bars'
import { Note } from '@/components/shared/layout'
import type { MapPoint } from '@/components/map/map-view'
import { MapView } from '@/components/map/map-view'
import { cellToUv } from '@/lib/map/layer'
import { ok } from '@/lib/query/api'
import { fraction, isFaded, pct, percentText, type Share } from '@/lib/stats/shapes'
import { ChartKind, type TipBar } from '@/lib/stats/tip'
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

const sideBar = (name: string, share: Share, look: string): TipBar => ({
  name,
  look,
  part: pct(share),
  value: share.total ? percentText(share) : undefined,
  note: share.total ? fraction(share) : 'no rounds',
  few: isFaded(share),
})

const gapPoint = (r: CellDiff, names: [string, string]): MapPoint => {
  const [t, o] = [pct(r.team), pct(r.opponent)]
  return {
    id: String(r.cell),
    ...cellToUv(r.cell),
    weight: Math.abs(t - o) / 100,
    colour: t >= o ? 'var(--chart-1)' : 'var(--chart-2)',
    label: r.callout,
    chart: {
      kind: ChartKind.bars,
      bars: [sideBar(names[0], r.team, 'bg-chart-1'), sideBar(names[1], r.opponent, 'bg-chart-2')],
    },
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
