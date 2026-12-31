import { AccuracyKind, usePlayers, type WinEstimate } from '@/api/generated'
import { detailMaps, fought, kd, kdText } from '@/components/players/fights-data'
import { facing } from '@/components/shared/faces'
import { Hero, PictureTile } from '@/components/shared/hero'
import { HoldsUp } from '@/components/shared/holds-up'
import { MapArt } from '@/components/shared/map-image'
import { TeamName } from '@/components/shared/names'
import { TeamShares } from '@/components/teams/team-shares'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useLinks } from '@/hooks/use-links'
import { usePageSearch, useTeamList } from '@/hooks/use-teams'
import { splash } from '@/lib/game/head-art'
import { teamTarget, vetoTarget } from '@/lib/nav/nav'
import { WindowKind } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { GREY_UNDER, live, numberOf, percentOf, percentText, solid, xOfN } from '@/lib/stats/shapes'
import { mapTitle } from '@/lib/text/format'
import type { MapPair } from './matchup-data'

const CLOSE = 15 // percentage points of maps won

function useLeader(team: string, window?: string) {
  const players = fought(ok(usePlayers(team, { window }).data)?.players ?? [])
  const [best] = players
    .filter((p) => detailMaps(p) >= GREY_UNDER && p.agents[0])
    .toSorted((a, b) => kd(b.fights) - kd(a.fights))
  return best && { ...best, team }
}

type WinChanceProps = {
  w: WinEstimate
  team: string
  opponent: string
  window?: string
  map?: string
}

/** Who wins more of its maps, with the leading player of each team. */
export function WinChance({ w, team, opponent, window, map }: WinChanceProps) {
  const { name } = useTeamList()
  const search = usePageSearch()
  const { pending, row } = useAccuracyRows()
  const ready = w.kind === AccuracyKind.win_estimate
  const records = [team, opponent].flatMap((slug) => {
    const r = w.records[slug]
    return r ? [{ slug, r }] : []
  })
  const [a, b] = records.map(({ r }) => (live(r) ? percentOf(r) : 0))
  const close = Math.abs(a - b) < CLOSE
  const mine = useLeader(team, window)
  const theirs = useLeader(opponent, window)
  const leaders = [mine, theirs].filter((x) => x !== undefined)
  return (
    <Hero
      mark="crosshair"
      title="Map win rate"
      lead="Over all games, whatever the filter says."
      aside={window && window !== WindowKind.all ? 'All games' : undefined}
      name={!ready ? 'Too few maps' : close ? 'Even' : <TeamName slug={a > b ? team : opponent} />}
      ground={map && splash(map)}
      {...facing(
        leaders.map((best) => ({
          player: best.name,
          of: best.team,
          agent: best.agents[0]!.agent,
          number: `K/D ${kdText(best.fights)}`,
        })),
      )}
      stats={records.map(({ slug, r }) => ({
        label: `${name(slug)} won`,
        ...numberOf(r, 'maps'),
      }))}
      actions={[
        { label: 'Plan the maps', to: vetoTarget(team, search) },
        { label: 'Match report', to: teamTarget(team, 'report', { vs: opponent, window }) },
      ]}
    >
      <span className="block max-w-[17rem]">
        {!ready
          ? `Not enough maps to say how ${name(team)} would do against ${name(opponent)}. Each team needs 10.`
          : `${close ? 'Both win about as many of their maps.' : `${name(a > b ? team : opponent)} wins more of its maps.`} Between them, our guess is about ${w.chance}% a map for ${name(team)}. `}
        {ready && !pending && <HoldsUp row={row(w.kind)} unit="maps" />}
      </span>
    </Hero>
  )
}

type EdgeProps = { pairs: MapPair[]; team: string; opponent: string }

/** The map to keep from them and the map to take, by the rounds each team wins there. */
export function useMapEdges({ pairs, team, opponent }: EdgeProps) {
  const { name } = useTeamList()
  const links = useLinks()
  const both = pairs
    .flatMap(({ map, t, o }) =>
      solid(t.rounds) && solid(o?.rounds) ? [{ map, t: t.rounds, o: o.rounds }] : [],
    )
    .map((x) => ({ ...x, gap: percentOf(x.t) - percentOf(x.o) }))
    .toSorted((a, b) => b.gap - a.gap)
  const [ban, take] = [both[0], both.at(-1)]
  const tile = (verb: 'ban' | 'pick', x: (typeof both)[number]) => {
    const [first, second] = verb === 'ban' ? [team, opponent] : [opponent, team]
    const [own, other] = verb === 'ban' ? [x.t, x.o] : [x.o, x.t]
    return (
      <PictureTile
        key={verb}
        name={`${name(opponent)} should ${verb}`}
        call={{
          page: links.map(x.map),
          title: mapTitle(x.map),
          value: percentText(own),
          sample: xOfN(own, 'rounds'),
          art: <MapArt map={x.map} />,
        }}
      >
        <TeamShares
          unit="rounds"
          go={links.map(x.map)}
          rows={[
            { slug: first, share: own },
            { slug: second, share: other },
          ]}
        />
      </PictureTile>
    )
  }
  return [
    ...(ban && ban.gap > 0 ? [tile('ban', ban)] : []),
    ...(take && take.gap < 0 ? [tile('pick', take)] : []),
  ]
}
