import { UtilityClass } from '@/hooks/utility-view'
import {
  useOperator,
  useOverview,
  usePlayers,
  useSpots,
  useCounters,
  useHabits,
  useVeto,
  AccuracyResult,
  HabitKey,
  Side,
} from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { noMapWhy } from '@/components/start/no-map'
import { icon as counterIcon, words as counterWords } from '@/components/shared/counter-lines'
import { mapTotals } from '@/lib/stats/totals'
import { FeatureTile, Peek } from '@/components/start/feature-tile'
import { MapImage } from '@/components/shared/map-image'
import { usePageMap } from '@/hooks/page-scope'
import { Share } from '@/components/shared/share'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'
import { percentOf, solid } from '@/lib/stats/shapes'
import type { OperatorOut } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useStart } from '@/hooks/use-start'

type StartNoteProps = { children: React.ReactNode }

const StartNote = ({ children }: StartNoteProps) => (
  <p className="text-label text-muted-foreground">{children}</p>
)

const strongestSide = (o: OperatorOut | undefined) =>
  o &&
  ([Side.defender, Side.attacker] as const)
    .filter((s) => solid(o.hold[s]))
    .sort((a, b) => percentOf(o.hold[b]) - percentOf(o.hold[a]))[0]

export function OperatorTile() {
  const { team, window } = useStart()
  const q = useOperator(team, { window })
  const o = ok(q.data)
  const side = strongestSide(o)
  return (
    <FeatureTile
      to="/teams/$team/operator"
      name="Operator"
      line="Who holds the Operator and the other big guns, where they stand and when."
      lead
      empty={!q.isPending && !side}
    >
      <Peek pending={q.isPending} data={o && side ? { o, side } : undefined}>
        {({ o, side }) => (
          <>
            <div className="text-label text-muted-foreground">
              {o.main_holder ?? 'Their holder'} holds one on {sideWord(side)}
            </div>
            <Share share={o.hold[side]} unit="rounds" percent className="text-kpi" />
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

function useTileMap() {
  const { team, window } = useStart()
  const overview = useOverview(team, { window })
  const { map } = usePageMap(undefined, true, window)
  const lost = !map && !overview.isPending
  const why = lost ? noMapWhy(overview) : undefined
  return { team, window, map, waiting: !map && overview.isPending, why }
}

export function UtilityTile() {
  const { team, window, map, waiting, why } = useTileMap()
  const q = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!team && !!map } })
  const lead = ok(q.data)
    ?.abilities.filter((r) => r.cls === UtilityClass.placeable && solid(r.rounds))
    .sort((a, b) => b.rounds.count - a.rounds.count)[0]
  const pending = waiting || (!!map && q.isPending)
  return (
    <FeatureTile
      to="/teams/$team/utility"
      name="Utility"
      line="Where their abilities are cast from, and which come down every round."
      lead
      empty={!pending && !lead}
      why={why}
    >
      <Peek pending={pending} data={lead && map ? { lead, map } : undefined}>
        {({ lead, map }) => (
          <>
            <div className="text-label text-muted-foreground">
              {capitalise(lead.agent)}'s {abilityTitle(lead.ability).toLowerCase()} on{' '}
              {mapTitle(map)}
            </div>
            <Share share={lead.rounds} unit="rounds" percent className="text-kpi" />
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function CounterTile() {
  const { team, window } = useStart()
  const q = useCounters(team, { window })
  const s = ok(q.data)?.flags[0]
  return (
    <FeatureTile
      to="/teams/$team/counters"
      name="Counters"
      line="Their strongest habits, each with the plan against it."
      lead
      empty={!q.isPending && !s}
    >
      <Peek pending={q.isPending} data={s}>
        {(s) => (
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex w-11 shrink-0 justify-center">{counterIcon(s)}</span>
            <span className="font-medium">{counterWords(s).lead}</span>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function BriefTile() {
  const { team, window } = useStart()
  const q = useOverview(team, { window })
  const ov = ok(q.data)
  return (
    <FeatureTile
      to="/teams/$team/report"
      name="Match report"
      line="One to three printable pages for the desk, light or dark."
      lead
      empty={!q.isPending && !ov?.maps.length}
    >
      <Peek pending={q.isPending} data={ov?.maps.length ? ov : undefined}>
        {(d) => (
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-kpi leading-none font-semibold">{d.maps.length}</span>
            <span className="xn">maps in their pool, one block each, ready to edit and print</span>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function MapsTile() {
  const { team, window } = useStart()
  const q = useOverview(team, { window })
  const ov = ok(q.data)
  const best = ov?.maps
    .filter((m) => solid(m.rounds))
    .sort((a, b) => percentOf(b.rounds) - percentOf(a.rounds))[0]
  const totals = ov && mapTotals(ov.maps)
  return (
    <FeatureTile
      to="/teams/$team/overview"
      name="Economy"
      line="Which maps and buys win rounds."
      empty={!q.isPending && !ov}
    >
      <Peek pending={q.isPending} data={totals}>
        {(t) => (
          <>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-label text-muted-foreground">Maps won</span>
              <Share share={t.maps} unit="maps" percent />
            </div>
            {best && (
              <div className="flex items-center gap-2">
                <MapImage map={best.map} width={44} height={20} />
                <span>Best: {mapTitle(best.map)}</span>
                <Share share={best.rounds} unit="rounds" percent compact />
              </div>
            )}
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function PlayersTile() {
  const { team, window } = useStart()
  const q = usePlayers(team, { window })
  const p = ok(q.data)
  const top = p?.players.find((pl) => pl.agents[0])
  return (
    <FeatureTile
      to="/teams/$team/players"
      name="Players"
      line="Who plays which agent."
      empty={!q.isPending && !top}
    >
      <Peek pending={q.isPending} data={top}>
        {(pl) => (
          <div className="flex items-center gap-2">
            <AgentIcon name={capitalise(pl.agents[0].agent)} size={22} />
            <span className="min-w-0 flex-1 truncate">
              {pl.name} on {capitalise(pl.agents[0].agent)}
            </span>
            <Share share={pl.agents[0].maps} unit="maps" percent compact />
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function HabitsTile() {
  const { team, window, map } = useStart()
  const q = useHabits(team, { window, map })
  const h = ok(q.data)
  const rows = h?.habits.filter((x) => x.key !== HabitKey.comp) ?? []
  const { habit } = useAccuracyRows()
  return (
    <FeatureTile
      to="/teams/$team/habits"
      name="Habits"
      line="How their play differs from the league."
      empty={!q.isPending && rows.length === 0}
    >
      <Peek pending={q.isPending} data={rows.length ? rows : undefined}>
        {(rows) => (
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-kpi leading-none font-semibold">
              {rows.filter((x) => habit(x.key, x.side) === AccuracyResult.holds_up).length} of{' '}
              {rows.length}
            </span>
            <span className="xn">habits held up in the test</span>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function VetoTile() {
  const { team, window } = useStart()
  const q = useVeto(team, { window })
  const ban = ok(q.data)
    ?.maps.filter((m) => solid(m.first_bans))
    .sort((a, b) => b.first_bans.count - a.first_bans.count)[0]
  return (
    <FeatureTile
      to="/teams/$team/veto"
      name="Map veto"
      line="What they ban and pick first."
      empty={!q.isPending && !ban}
    >
      <Peek pending={q.isPending} data={ban}>
        {(m) => (
          <div className="flex items-center gap-2">
            <MapImage map={m.map} width={44} height={20} />
            <span>First ban {mapTitle(m.map)}</span>
            <Share share={m.first_bans} unit="series" percent compact />
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function SpotsTile() {
  const { team, window, map, waiting, why } = useTileMap()
  const q = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!team && !!map } })
  const d = ok(q.data)
  const pending = waiting || (!!map && q.isPending)
  return (
    <FeatureTile
      to="/teams/$team/spots"
      name="Spots"
      line="Where each ability is cast from, round after round."
      empty={!pending && !d?.spots.length}
      why={why}
    >
      <Peek pending={pending} data={d?.spots.length ? d : undefined}>
        {(s) => (
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-kpi leading-none font-semibold">{s.spots.length}</span>
            <span className="xn">spots on {map ? mapTitle(map) : 'the map'}</span>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function MatchupTile() {
  const { vs } = useStart()
  return (
    <FeatureTile
      to="/teams/$team/matchup"
      name="Head to head"
      line="Their team and yours side by side on one map."
    >
      <StartNote>
        {vs
          ? 'Open it to see both teams on the same spots.'
          : 'Tell us which team you are to compare the two.'}
      </StartNote>
    </FeatureTile>
  )
}
