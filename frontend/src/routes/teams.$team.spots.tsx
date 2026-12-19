import { MapSide } from '@/components/map/use-map-view'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useState } from 'react'
import { useSpots, Evidence, Unit } from '@/api/generated'
import type { Spot } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon, SideDot } from '@/components/shared/icons'
import { Block, KpiStrip, Seg, Verdict } from '@/components/shared/layout'
import { useTop } from '@/hooks/use-top'
import type { Line } from '@/components/shared/layout'
import { SiteReadBlock } from '@/components/spots/site-read-block'
import { MapView } from '@/components/map/map-view'
import type { MapPoint } from '@/components/map/map-view'
import { usePageMap } from '@/hooks/page-scope'
import { RateText } from '@/components/shared/rate'
import { EmptyState } from '@/components/shared/section'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
import { Kpi } from '@/components/shared/viz'
import { abilityTitle } from '@/lib/map/layer'
import { splitCsv, mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { useNoMap } from '@/hooks/use-no-map'
import { usePin } from '@/hooks/use-pin'
import { portrait } from '@/lib/game/val-assets'
import { solid } from '@/lib/stats/rate'
import { Tip } from '@/components/shared/hint'
import { cn } from '@/lib/utils'
import { ok } from '@/lib/query/api'
import { matchesAgent } from '@/lib/game/agents'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export const Route = createFileRoute('/teams/$team/spots')({
  validateSearch: pageSearch('window', 'map', 'side', 'agent', 'player', 'ability'),
  component: Spots,
})

const id = (s: Spot) => `${s.cell}|${s.agent}|${s.ability}|${s.side}|${s.rounds.x}`
const share = (s: Spot) => (s.rounds.n ? s.rounds.x / s.rounds.n : 0)

function Spots() {
  const { team } = Route.useParams()
  const { side: sideParam, agent: agentParam, player: playerParam, ability } = Route.useSearch()
  const [agent, player] = [splitCsv(agentParam), splitCsv(playerParam)]
  const navigate = useNavigate()
  const { window, map } = usePageMap()
  const q = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!team && !!map } })
  const side = sideParam ?? MapSide.both
  const noMap = useNoMap('Spots', team, window, undefined, map)
  const [theirs, setTheirs] = useState(false)
  const [hover, setHover] = useState<string>()
  const [pin, setPin] = usePin([
    team,
    window,
    map,
    sideParam,
    agentParam,
    playerParam,
    ability,
    theirs,
  ])
  const d = ok(q.data)
  const setAgent = (a: string) =>
    navigate({ to: '.', search: (x) => ({ ...x, agent: agent.includes(a) ? undefined : a }) })
  const active = [
    sideParam && {
      label: `Remove Side: ${capitalise(sideWord(sideParam))}`,
      run: () => navigate({ to: '.', search: (x) => ({ ...x, side: undefined }) }),
    },
    agent.length > 0 && {
      label: `Remove Agent: ${agent.map(capitalise).join(', ')}`,
      run: () => navigate({ to: '.', search: (x) => ({ ...x, agent: undefined }) }),
    },
    player.length > 0 && {
      label: `Remove Player: ${player.join(', ')}`,
      run: () => navigate({ to: '.', search: (x) => ({ ...x, player: undefined }) }),
    },
    ability && {
      label: `Remove Ability: ${abilityTitle(ability)}`,
      run: () => navigate({ to: '.', search: (x) => ({ ...x, ability: undefined }) }),
    },
    theirs && { label: 'Show all spots', run: () => setTheirs(false) },
    pin && { label: 'Remove pin', run: () => setPin(undefined) },
  ].filter((x): x is { label: string; run: () => void } => !!x)
  const keep = (s: Spot) =>
    (side === MapSide.both || s.side === side) &&
    matchesAgent(s.agent, agent) &&
    (!player.length || player.some((p) => s.players.includes(p))) &&
    (!ability || s.ability === ability) &&
    (!theirs || s.evidence === Evidence.repeats)
  const list = (d?.spots ?? [])
    .filter((s) => keep(s) && (!pin || id(s) === pin))
    .sort(
      (a, b) =>
        Number(b.evidence === Evidence.repeats) - Number(a.evidence === Evidence.repeats) ||
        share(b) - share(a),
    )
  const shown = useTop(list, 10)
  const g = d?.grid ?? 20
  const rank = new Map(shown.rows.map((s, i) => [id(s), i + 1]))
  const kept = (d?.spots ?? []).filter(keep)
  const points: MapPoint[] = kept.map((s) => ({
    id: id(s),
    u: ((s.cell % g) + 0.5) / g,
    v: (Math.floor(s.cell / g) + 0.5) / g,
    weight: s.rounds.x,
    side: s.side,
    agent: capitalise(s.agent),
    ability: s.ability,
    label: `${abilityTitle(s.ability)}${s.evidence === Evidence.repeats ? ', their habit' : ''}`,
    rate: s.rounds,
    badge: rank.get(id(s)),
    ring: s.evidence === Evidence.repeats,
    tip: (
      <div className="text-muted-foreground">
        League <RateText rate={s.league} compact />, {s.players.join(', ')}
      </div>
    ),
  }))
  const habits = kept.filter((s) => s.evidence === Evidence.repeats)
  const repeated = [...kept].filter((s) => solid(s.rounds)).sort((a, b) => share(b) - share(a))
  const lines: Line[] = habits.length
    ? habits.slice(0, 3).map((s) => ({
        lead: `Expect ${capitalise(s.agent)}'s ${abilityTitle(s.ability).toLowerCase()} on ${sideWord(s.side)}.`,
        rest: (
          <>
            Same place in <RateText rate={s.rounds} />, league <RateText rate={s.league} />.
          </>
        ),
      }))
    : repeated.slice(0, 2).map((s, i) => ({
        lead: `${capitalise(s.agent)}'s ${abilityTitle(s.ability).toLowerCase()} repeats on ${sideWord(s.side)}.`,
        rest: (
          <>
            Same place in <RateText rate={s.rounds} />, league <RateText rate={s.league} />.
            {i === 0 &&
              ' Not yet their habit: that takes a setup in 4 or more maps, well above the league.'}
          </>
        ),
      }))
  const kpiSpots = (habits.length ? habits : [...kept].sort((a, b) => share(b) - share(a))).slice(
    0,
    4,
  )
  return (
    <>
      <PageHead
        scope={scopeOf(q.data)}
        artMap={map}
        artWait={!map && !noMap}
        filters={['map', 'side', 'agent', 'player', 'ability']}
        required={['map']}
        abilities={(d?.abilities ?? [])
          .map((a) => ({
            value: a.ability,
            label: abilityTitle(a.ability),
            note: `${a.rounds.x}/${a.rounds.n} rounds`,
          }))
          .sort((a, b) => a.label.localeCompare(b.label))}
      />
      <Status pending={false} res={q.data} />
      {noMap && <EmptyState {...noMap} />}
      {map && <SiteReadBlock team={team} map={map} window={window} />}
      {d && map && d.spots.length === 0 && (
        <EmptyState
          what={`No repeated spot on ${mapTitle(map)}`}
          why="A spot needs the same cast within 3.5 m in 3 or more rounds, and none has that here. A wider window or another map may have enough."
        />
      )}
      {d && map && d.spots.length > 0 && kept.length === 0 && (
        <EmptyState
          what="No spot for these filters"
          why={`0/${d.spots.length} spots on ${mapTitle(map)} match every filter above.`}
          remove={active}
        />
      )}
      {d && map && kept.length > 0 && (
        <>
          <Verdict
            compact
            lines={lines}
            empty={`0/${kept.length} spots on this map are habits. A habit is a setup in 4 or more maps, well above the league.`}
            image={
              habits[0] && (
                <img
                  src={portrait(habits[0].agent)}
                  alt=""
                  className="h-full max-h-40 object-contain"
                />
              )
            }
          />
          <KpiStrip>
            {kpiSpots.map((s, i) => (
              <Kpi
                key={`${s.cell}${s.ability}${s.side}${i}`}
                label={`${capitalise(s.agent)} ${abilityTitle(s.ability).toLowerCase()}, ${sideWord(s.side)}`}
                rate={s.rounds}
                league={s.league}
                note={`Rounds with this cast, ${s.evidence === Evidence.repeats ? 'their habit' : 'repeated spot'}`}
              />
            ))}
          </KpiStrip>
          <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
            <div data-attn="spots-map" className="min-w-0 [&>section]:h-full">
              <Block
                title="Where are the repeated spots?"
                sub="Where the caster stood, within 3.5 m in 3 or more rounds. Numbers match the list; red attack, teal defence, ringed: their habit"
              >
                <MapView
                  map={map}
                  unit={Unit.rounds}
                  grid={g}
                  points={points}
                  side={side}
                  onSide={(v) =>
                    navigate({
                      to: '.',
                      search: (x) => ({ ...x, side: v === MapSide.both ? undefined : v }),
                    })
                  }
                  hover={hover}
                  onHover={setHover}
                  selected={pin}
                  onSelect={setPin}
                  max={Math.max(1, ...d.spots.map((x) => x.rounds.x))}
                />
              </Block>
            </div>
            <div data-attn="spots-list" className="min-w-0 [&>section]:h-full">
              <Block
                title="Which abilities, and are they habits?"
                sub="Share of their rounds with the cast at that spot, against the league. Setup: more than half of the casts before 20 s. Their habit: a setup in 4 or more maps, in 80% or more of them, well above the league."
              >
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <Seg
                    label="Habits"
                    value={theirs ? 'y' : 'n'}
                    options={
                      [
                        ['n', 'All spots'],
                        ['y', 'Their habits only'],
                      ] as const
                    }
                    onChange={(v) => setTheirs(v === 'y')}
                  />
                </div>
                {list.length === 0 ? (
                  <EmptyState
                    what="No spot for these filters"
                    why={`${d.spots.length} spots on ${mapTitle(map)}, none matches every filter above.`}
                    remove={active}
                  />
                ) : (
                  <div
                    className="overflow-x-auto"
                    tabIndex={0}
                    role="region"
                    aria-label="Spots table"
                  >
                    <Table className="min-w-[420px] table-fixed">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-11">#</TableHead>
                          <TableHead>Ability</TableHead>
                          <TableHead className="w-[8.5rem] text-right">Their rounds</TableHead>
                          <TableHead className="w-[7.5rem] pl-2 text-right">League</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {shown.rows.map((s, i) => (
                          <TableRow
                            key={id(s)}
                            onMouseEnter={() => setHover(id(s))}
                            onMouseLeave={() => setHover(undefined)}
                            onClick={() => setPin(pin === id(s) ? undefined : id(s))}
                            className={cn(
                              'h-11 cursor-pointer',
                              (hover === id(s) || pin === id(s)) && 'bg-accent',
                            )}
                          >
                            <TableCell className="xn">
                              <button
                                type="button"
                                aria-label={`Pin spot ${i + 1}, ${abilityTitle(s.ability)}`}
                                aria-pressed={pin === id(s)}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setPin(pin === id(s) ? undefined : id(s))
                                }}
                                onFocus={() => setHover(id(s))}
                                onBlur={() => setHover(undefined)}
                                className="grid min-h-11 w-full cursor-pointer place-items-center rounded-md focus-visible:outline-2 focus-visible:outline-ring"
                              >
                                {i + 1}
                              </button>
                            </TableCell>
                            <TableCell className="overflow-hidden">
                              <span className="flex min-w-0 items-center gap-2">
                                <SideDot side={s.side} />
                                <button
                                  type="button"
                                  aria-label={`Filter by ${capitalise(s.agent)}`}
                                  aria-pressed={agent.includes(s.agent)}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setAgent(s.agent)
                                  }}
                                  className="grid min-h-6 min-w-6 shrink-0 cursor-pointer place-items-center rounded-md outline-offset-1 hover:ring-2 hover:ring-brand focus-visible:outline-2 focus-visible:outline-ring"
                                >
                                  <AgentIcon name={capitalise(s.agent)} size={22} />
                                </button>
                                <AbilityIcon ability={s.ability} size={20} />
                                <Tip tip={abilityTitle(s.ability)}>
                                  <span className="min-w-0 truncate">
                                    {abilityTitle(s.ability)}
                                  </span>
                                </Tip>
                                {s.evidence === Evidence.repeats && (
                                  <span className="shrink-0 whitespace-nowrap rounded-chip bg-accent-tint px-[7px] py-0.5 text-[11px] font-semibold text-accent-text">
                                    Their habit
                                  </span>
                                )}
                                {s.early.x * 2 > s.early.n && (
                                  <span className="shrink-0 text-caption text-faint">setup</span>
                                )}
                              </span>
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-right">
                              <RateText rate={s.rounds} compact />
                              <span className="xn"> {s.rounds.unit}</span>
                            </TableCell>
                            <TableCell className="whitespace-nowrap pl-2 text-right">
                              <RateText rate={s.league} compact />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                {shown.toggle}
              </Block>
            </div>
          </div>
        </>
      )}
    </>
  )
}
