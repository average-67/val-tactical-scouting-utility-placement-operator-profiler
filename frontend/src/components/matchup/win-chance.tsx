import { AccuracyKind, usePlayers, type WinEstimate } from '@/api/generated'
import { detailMaps, fought, kd, kdText } from '@/components/players/fights-data'
import { Hero, PictureTile } from '@/components/shared/hero'
import { HoldsUp } from '@/components/shared/holds-up'
import { MapArt } from '@/components/shared/map-image'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useTeamList } from '@/hooks/use-teams'
import { splash } from '@/lib/game/head-art'
import { portrait } from '@/lib/game/val-assets'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { GREY_UNDER, live, numberOf, percentOf, shareText, solid } from '@/lib/stats/shapes'
import { mapTitle } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import type { MapPair } from './matchup-data'

const CLOSE = 15 // percentage points of maps won

/** The player who leads each team, on the agent they play most. */
function Leader({ team, window, left }: { team: string; window?: string; left?: boolean }) {
  const players = fought(ok(usePlayers(team, { window }).data)?.players ?? [])
  const [best] = players
    .filter((p) => detailMaps(p) >= GREY_UNDER && p.agents[0])
    .toSorted((a, b) => kd(b.fights) - kd(a.fights))
  if (!best) return null
  return (
    <span className={cn('absolute inset-y-0 w-1/2', left ? 'left-[14%]' : '-right-[4%]')}>
      <img
        src={portrait(best.agents[0]!.agent)}
        alt=""
        className={cn(
          'absolute bottom-0 left-1/2 h-[96%] max-h-[26rem] max-w-none -translate-x-1/2',
          !left && '-scale-x-100',
        )}
      />
      <span className="absolute inset-x-0 bottom-3 mx-auto w-fit rounded-sm bg-background/80 px-2 py-0.5 text-label font-medium max-sm:hidden">
        {best.name} <span className="text-muted-foreground">K/D {kdText(best.fights)}</span>
      </span>
    </span>
  )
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
  const { pending, row } = useAccuracyRows()
  const ready = w.kind === AccuracyKind.win_estimate
  const records = [team, opponent].flatMap((slug) => {
    const r = w.records[slug]
    return r ? [{ slug, r }] : []
  })
  const [a, b] = records.map(({ r }) => (live(r) ? percentOf(r) : 0))
  const close = Math.abs(a - b) < CLOSE
  return (
    <Hero
      mark="crosshair"
      title="Who wins more of their maps?"
      lead="Over all games, whatever the filter says."
      name={!ready ? 'Too few maps' : close ? 'About even' : name(a > b ? team : opponent)}
      ground={map && splash(map)}
      art={
        <>
          <Leader team={team} window={window} left />
          <Leader team={opponent} window={window} />
        </>
      }
      stats={records.map(({ slug, r }) => ({
        label: `${name(slug)} won`,
        ...numberOf(r, 'maps'),
      }))}
    >
      <span className="block max-w-[17rem]">
        {!ready
          ? `Not enough maps to say how ${name(team)} would do against ${name(opponent)}. Each team needs 10.`
          : `${close ? 'Both win about as many of their maps.' : `${name(a > b ? team : opponent)} wins more of its maps.`} Between them, about ${w.chance}% a map for ${name(team)}. `}
        {!pending && <HoldsUp row={row(w.kind)} unit="maps" />}
      </span>
    </Hero>
  )
}

type EdgeProps = { pairs: MapPair[]; team: string; opponent: string; window?: string }

/** The map to keep from them and the map to take, by the rounds each team wins there. */
export function useMapEdges({ pairs, team, opponent, window }: EdgeProps) {
  const { name } = useTeamList()
  const both = pairs
    .flatMap(({ map, t, o }) =>
      solid(t.rounds) && solid(o?.rounds) ? [{ map, t: t.rounds, o: o.rounds }] : [],
    )
    .map((x) => ({ ...x, gap: percentOf(x.t) - percentOf(x.o) }))
    .toSorted((a, b) => b.gap - a.gap)
  const [ban, take] = [both[0], both.at(-1)]
  const tile = (label: string, x: (typeof both)[number], first: string, second: string) => (
    <PictureTile
      key={label}
      name={label}
      call={{
        page: teamTarget(team, 'veto', { vs: opponent, window }),
        title: mapTitle(x.map),
        ...numberOf(first === team ? x.t : x.o, `rounds ${name(first)} won`),
        league: `${name(second)} ${shareText(first === team ? x.o : x.t, 'rounds')}`,
        art: <MapArt map={x.map} />,
      }}
    />
  )
  return [
    ...(ban && ban.gap > 0 ? [tile('Take away', ban, team, opponent)] : []),
    ...(take && take.gap < 0 ? [tile('Play it', take, opponent, team)] : []),
  ]
}
