import type { ReactNode } from 'react'
import { useSpots } from '@/api/generated'
import type { SpotsOut } from '@/api/generated'
import { Note } from '@/components/shared/layout'
import { Hint } from '@/components/shared/hint'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import { biggestMark } from '@/lib/text/matchup-text'
import { mapTitle, capitalise } from '@/lib/text/format'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { ok } from '@/lib/query/api'
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'

const spotPoints = (d?: SpotsOut): MapPoint[] =>
  [...(d?.spots ?? [])]
    .sort((x, y) => y.rounds.count - x.rounds.count)
    .slice(0, 25)
    .map((s, i) => ({
      id: `${s.cell}${s.ability}${s.side}${i}`,
      ...cellToUv(s.cell, d?.grid),
      weight: s.rounds.count,
      side: s.side,
      agent: capitalise(s.agent),
      ability: s.ability,
      label: abilityTitle(s.ability),
      rate: s.rounds,
    }))

type SideBySideProps = {
  team: string
  opponent: string
  map: string
  window?: string
  names: [string, string]
  children?: ReactNode
}

export function SideBySide({ team, opponent, map, window, names, children }: SideBySideProps) {
  const a = useSpots(team, { map, window })
  const b = useSpots(opponent, { map, window })
  const sa = ok(a.data)
  const sb = ok(b.data)
  const top = [...(sa?.spots ?? []), ...(sb?.spots ?? [])]
    .map((s) => s.rounds)
    .sort((x, y) => y.count - x.count)[0]
  const max = Math.max(1, top?.count ?? 1)
  return (
    <Card asChild className="mt-(--g) shadow-1 p-(--g)">
      <section>
        <h2 className="text-base font-bold">
          <Hint
            side="right"
            tip={`The 25 most repeated spots in the chosen window, same size scale (${biggestMark(top)})`}
          >{`Where do both teams put utility on ${mapTitle(map)}?`}</Hint>
        </h2>
        {children && <div className="mt-3">{children}</div>}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <SidePane name={names[0]} map={map} data={sa} res={a} max={max} />
          <SidePane name={names[1]} map={map} data={sb} res={b} max={max} />
        </div>
      </section>
    </Card>
  )
}

type SidePaneProps = {
  name: string
  map: string
  data?: SpotsOut
  res: { isPending: boolean; data?: { status: number } }
  max: number
}

function SidePane({ name, map, data, res, max }: SidePaneProps) {
  return (
    <div>
      <div className="mb-2 font-medium">{name}</div>
      {data ? (
        <MapView
          map={map}
          points={spotPoints(data)}
          unit="rounds"
          max={max}
          defaultMode="icons"
          bare
        />
      ) : res.isPending ? (
        <Skeleton className="aspect-square w-full" role="status" aria-label="Loading" />
      ) : res.data && res.data.status !== 200 ? (
        <Note>{`No spots for ${name} on ${mapTitle(map)} in this window.`}</Note>
      ) : (
        <Note>No repeated spots on this map.</Note>
      )}
    </div>
  )
}
