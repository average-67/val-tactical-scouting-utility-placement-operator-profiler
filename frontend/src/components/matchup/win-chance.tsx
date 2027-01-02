import { unitCount } from '@/lib/text/units'
import { AccuracyKind, usePlayers, type WinEstimate } from '@/api/generated'
import { kd, kdText } from '@/components/players/fights/fights-data'
import { facing } from '@/components/shared/pictures/faces'
import { Hero, PictureTile } from '@/components/shared/cards/hero'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { MapArt } from '@/components/shared/pictures/map-image'
import { TeamName } from '@/components/shared/layout/names'
import { TeamShares } from '@/components/teams/team-shares'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { useLinks } from '@/hooks/address/use-links'
import { useTeamList, usePageSearch } from '@/hooks/data/use-teams'
import { teamTarget, vetoTarget } from '@/lib/nav/nav'
import { splash } from '@/lib/game/head-art'
import { ALL_GAMES } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import {
  GREY_UNDER,
  live,
  numberOf,
  percentOf,
  percentText,
  solid,
  xOfN,
  sumShares,
} from '@/lib/stats/shapes'
import { mapTitle } from '@/lib/text/format'
import type { MapPair } from './matchup-data'

const CLOSE = 15

function useLeader(team: string) {
  const players = ok(usePlayers(team, { window: ALL_GAMES }).data)?.players ?? []
  const [best] = players
    .filter((p) => p.totals.maps >= GREY_UNDER && p.agents[0])
    .toSorted((a, b) => kd(b.totals) - kd(a.totals))
  return best && { ...best, team }
}

type WinChanceProps = {
  w: WinEstimate
  team: string
  opponent: string
  window?: string
  map?: string
}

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
  const mine = useLeader(team)
  const theirs = useLeader(opponent)
  const leaders = [mine, theirs].filter((x) => x !== undefined)
  return (
    <Hero
      mark="crosshair"
      title="Map win rate"
      lead="Over all games, whatever the filter says."
      aside={window && window !== ALL_GAMES ? 'All games' : undefined}
      name={!ready ? 'Too few maps' : close ? 'Even' : <TeamName slug={a > b ? team : opponent} />}
      ground={map && splash(map)}
      {...facing(
        leaders.map((best) => ({
          player: best.name,
          of: best.team,
          agent: best.agents[0]!.agent,
          number: `K/D ${kdText(best.totals)}`,
        })),
      )}
      stats={[
        ...(ready
          ? [
              {
                label: `${name(team)} to win`,
                value: `${w.chance}%`,
                test: !pending && <HoldsUp row={row(w.kind)} unit="maps" />,
                tip: {
                  title: `${name(team)} to win a map`,
                  value: `${w.chance}%`,
                  foot: [
                    `${w.chance}%, ${unitCount(sumShares(records.map((x) => x.r)).total, 'maps')}: ${records.map(({ slug, r }) => `${r.total} of ${name(slug)}`).join(' and ')}.`,
                  ],
                },
              },
            ]
          : []),
        ...records.map(({ slug, r }) => ({
          label: `${name(slug)} won`,
          ...numberOf(r, 'maps'),
        })),
      ]}
      actions={[
        { label: 'Plan the maps', to: vetoTarget(team, search) },
        { label: 'Match report', to: teamTarget(team, 'report', { vs: opponent, window }) },
      ]}
      said={
        !ready
          ? `Not enough maps to say how ${name(team)} would do against ${name(opponent)}. Each team needs 10.`
          : close
            ? 'Both win about as many of their maps.'
            : `${name(a > b ? team : opponent)} wins more of its maps.`
      }
    />
  )
}

type EdgeProps = { pairs: MapPair[]; team: string; opponent: string }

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
