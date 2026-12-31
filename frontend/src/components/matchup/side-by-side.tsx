import { useSpots } from '@/api/generated'
import type { SpotsOut } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { SubHead } from '@/components/shared/layout/block'
import { TeamName } from '@/components/shared/layout/names'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import { capitalise } from '@/lib/text/format'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { ok } from '@/lib/query/api'
import { Skeleton } from '@/components/ui/skeleton'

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
      tag: s.owner ?? s.players[0],
      label: abilityTitle(s.ability),
      rate: s.rounds,
    }))

type SideBySideProps = {
  team: string
  opponent: string
  map: string
  window?: string
}

export function SideBySide({ team, opponent, map, window }: SideBySideProps) {
  const a = useSpots(team, { map, window })
  const b = useSpots(opponent, { map, window })
  const sa = ok(a.data)
  const sb = ok(b.data)
  const top = [...(sa?.spots ?? []), ...(sb?.spots ?? [])]
    .map((s) => s.rounds)
    .sort((x, y) => y.count - x.count)[0]
  const max = Math.max(1, top?.count ?? 1)
  return (
    <div className="grid gap-(--g) @xl:grid-cols-2">
      <SidePane slug={team} map={map} data={sa} res={a} max={max} />
      <SidePane slug={opponent} map={map} data={sb} res={b} max={max} />
    </div>
  )
}

type SidePaneProps = {
  slug: string
  map: string
  data?: SpotsOut
  res: { isPending: boolean; data?: { status: number; data: unknown } }
  max: number
}

function SidePane({ slug, map, data, res, max }: SidePaneProps) {
  return (
    <div>
      <SubHead>
        <TeamName slug={slug} />
      </SubHead>
      {data ? (
        <MapView map={map} points={spotPoints(data)} unit="rounds" max={max} />
      ) : res.isPending ? (
        <Skeleton className="aspect-square w-full" role="status" aria-label="Loading" />
      ) : (
        <FailedNote res={res.data} />
      )}
    </div>
  )
}
