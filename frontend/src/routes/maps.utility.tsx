import { PlayerFlag } from '@/components/scout/player-flag'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Fragment, useState } from 'react'
import { useMapsUtility, useSpots, useTeams } from '@/api/generated'
import type { AbilityRow, Rate } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { AbilityIcon, Block, KpiStrip, Note, Seg, Verdict } from '@/components/scout/dash'
import type { Line } from '@/components/scout/dash'
import { MapView } from '@/components/scout/map-view'
import type { MapPoint } from '@/components/scout/map-view'
import { usePageMap } from '@/components/scout/page-filters'
import { RateText } from '@/components/scout/rate'
import { EmptyState } from '@/components/scout/section'
import { PageHead, scopeOf, Status } from '@/components/scout/shell'
import { Kpi } from '@/components/scout/viz'
import { csv, mapTitle } from '@/lib/format'
import { abilityTitle, cells, drawnLine } from '@/lib/layer'
import { percent, solid } from '@/lib/rate'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/maps/utility')({ component: Utility })

const norm = (a: string) => a.toLowerCase().replace(/[^a-z]/g, '')
const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
/** Placed utility first: it is what the opponent leaves behind to read. */
const CLASSES = [
  ['placeable', 'Placed', 'traps, cameras, walls and sensors'],
  ['recon', 'Recon', 'darts, drones, bolts'],
  ['smoke', 'Smokes', 'vision blockers'],
  ['stall', 'Stalls', 'slows, stuns, nets'],
  ['flash', 'Flashes', 'blinds'],
  ['ultimate', 'Ultimates', ''],
  ['other', 'Other', ''],
] as const
const CLS_OPTIONS = [['all', 'All classes'], ...CLASSES.map(([k, l]) => [k, l] as const)] as const
const rank = (c: string) => CLASSES.findIndex(([k]) => k === c)

/** Casts counted in the marked cells: a share of all casts in those cells. */
const casts = (x: number, n: number): Rate => ({ x, n, unit: 'casts', hidden: false, low: null, high: null, thin: n < 8 })

function Utility() {
  const { team, side, against: opponent, agent: agentParam, player: playerParam, ability } = Route.useSearch()
  const [agent, player] = [csv(agentParam), csv(playerParam)]
  const navigate = useNavigate()
  const { window, map } = usePageMap(opponent)
  const enabled = { query: { enabled: !!map && !!window } as never }
  const q = useMapsUtility(team, { map: map ?? '', window, opponent }, enabled)
  const sp = useSpots(team, { map: map ?? '', window, opponent }, enabled)
  const layer = q.data?.status === 200 ? q.data.data : undefined
  const rowsAll = sp.data?.status === 200 ? sp.data.data.abilities : []
  const [cls, setCls] = useState<string>('all')
  const [hover, setHover] = useState<string>()
  // a pinned cell belongs to the filters it was made under; a filter change drops it
  const [pinState, setPinState] = useState<{ at: string; id: string }>()
  const at = [team, window, map, opponent, side, agentParam, playerParam, ability, cls].join('|')
  const pin = pinState?.at === at ? pinState.id : undefined
  if (pinState && pinState.at !== at) setPinState(undefined)
  const setPin = (v?: string) => setPinState(v ? { at, id: v } : undefined)
  const [dot, setDot] = useState<string>()
  const all = layer ? cells(layer) : []
  const key = (c: (typeof all)[number]) => `${c.u},${c.v},${c.side}`
  // Row filters: the API has none of these, so they narrow the rows the page already has.
  const rows = rowsAll
    .filter((r) => (!agent.length || agent.some((a) => norm(r.agent) === norm(a))) && (!player.length || player.includes(r.top_player ?? '')) && (!ability || r.ability === ability) && (cls === 'all' || r.cls === cls))
    .sort((a, b) => rank(a.cls) - rank(b.cls) || b.rounds.x - a.rounds.x)
  const allowed = new Set(rows.map((r) => r.ability))
  const inCell = (c: (typeof all)[number]) => (side ? c.side === side : true) && allowed.has(c.ability ?? '')
  const pinned = pin ? new Set(all.filter((c) => key(c) === pin).map((c) => c.ability)) : undefined
  const on = hover ?? (ability && allowed.has(ability) ? ability : undefined)
  const visible = rows.filter((r) => !pinned || pinned.has(r.ability))
  const marks = new Map<string, MapPoint & { abilities: Map<string, number> }>()
  for (const c of all.filter((c) => inCell(c) && (!on || c.ability === on))) {
    const m = marks.get(key(c)) ?? { id: key(c), u: c.u, v: c.v, weight: 0, side: c.side, label: '', abilities: new Map() }
    m.weight += c.count
    m.abilities.set(c.ability ?? '', (m.abilities.get(c.ability ?? '') ?? 0) + c.count)
    marks.set(m.id, m)
  }
  const sideTotal = all.filter((c) => !side || c.side === side).reduce((t, c) => t + c.count, 0)
  const agentOf = (a: string) => rowsAll.find((r) => r.ability === a)?.agent
  const points: MapPoint[] = [...marks.values()].map((m) => {
    const best = [...m.abilities.entries()].sort((a, b) => b[1] - a[1])
    return {
      ...m,
      agent: agentOf(best[0][0]) && title(agentOf(best[0][0])!),
      ability: best[0][0],
      label: best.length > 1 ? `${abilityTitle(best[0][0])} and ${best.length - 1} more` : abilityTitle(best[0][0]),
      rate: casts(m.weight, sideTotal),
      tip: best.length > 1 && (
        <ul className="mt-1 space-y-0.5">
          {best.slice(0, 4).map(([a, n]) => (
            <li key={a} className="flex items-center gap-1.5 text-muted-foreground"><AbilityIcon ability={a} size={14} />{abilityTitle(a)} <span className="xn">{n}/{sideTotal}</span></li>
          ))}
        </ul>
      ),
    }
  })
  const total = all.reduce((t, c) => t + c.count, 0)
  const sum = (f: (c: (typeof all)[number]) => boolean) => all.filter(f).reduce((t, c) => t + c.count, 0)
  const placed = rowsAll.filter((r) => r.cls === 'placeable' && solid(r.rounds)).sort((a, b) => b.rounds.x - a.rounds.x)
  const lines: Line[] = placed.slice(0, 3).map((r) => ({
    lead: `${title(r.agent)}'s ${abilityTitle(r.ability).toLowerCase()} goes down in ${percent(r.rounds)}% of rounds.`,
    rest: (
      <>
        <RateText rate={r.rounds} />
        {r.median_t !== null && <>, usually {Math.round(r.median_t)} s into the live round</>}
        {r.top_player && <>, mostly {r.top_player}</>}.
      </>
    ),
  }))
  const top = rows[0] ?? placed[0]
  const heading = (c: string) => CLASSES.find(([k]) => k === c)
  const teams = useTeams()
  const scope = scopeOf(q.data)
  const against = opponent && (teams.data?.status === 200 ? teams.data.data.find((t) => t.slug === opponent)?.name : undefined) || opponent
  const setAbility = (a?: string) => navigate({ to: '.', search: (x) => ({ ...x, ability: x.ability === a ? undefined : a }) })
  const drawn = drawnLine(layer?.abilities ?? [], ability)
  return (
    <>
      <PageHead
        scope={scopeOf(q.data)}
        filters={['against', 'map', 'side', 'agent', 'player', 'ability']}
        required={['map']}
        abilities={rowsAll.map((r) => ({ value: r.ability, label: abilityTitle(r.ability), count: r.rounds.x })).sort((a, b) => a.label.localeCompare(b.label))}
      />
      <Status pending={false} res={q.data?.status === 200 ? sp.data : q.data} />
      {layer && map && (
        <>
                      <Verdict
          compact
              lines={lines}
              empty="Too few casts in the marked cells to name a favourite ability."
              image={top && <img src={`/val/portrait/${norm(top.agent)}.webp`} alt="" className="h-full max-h-40 object-contain" />}
            />
          <KpiStrip>
            {placed.slice(0, 2).map((r) => (
              <Kpi key={r.ability} label={`${title(r.agent)} ${abilityTitle(r.ability).toLowerCase()}: rounds with a cast`} rate={r.rounds} note={r.buy_phase.n ? `${r.buy_phase.x}/${r.buy_phase.n} casts in the buy phase` : undefined} />
            ))}
            <Kpi label="Attack casts in marked cells" rate={casts(sum((c) => c.side === 'attacker'), total)} />
            <Kpi label="Defence casts in marked cells" rate={casts(sum((c) => c.side === 'defender'), total)} />
          </KpiStrip>
          <p className="mt-2 text-label text-faint">
            {[scope ? `${scope.maps} maps on ${mapTitle(map)}` : mapTitle(map), against && `against ${against}`].filter(Boolean).join(', ')}: the map and the list count the same casts.
            {drawn && ` ${drawn}`}
          </p>
          <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div data-attn="utility-map" className="min-w-0 [&>section]:h-full">
              <Block title="Where do they cast from?" sub="Where the caster stood, not where the ability landed; cells with 8 or more casts. Size is the casts there, hover a row of the list to see only its casts">
                {ability && points.length === 0 ? (
                  <EmptyState
                    what={`No ${abilityTitle(ability)} cell to draw`}
                    why={`${drawn ?? (rowsAll.some((r) => r.ability === ability) ? `${abilityTitle(ability)}: too few casts to publish a count.` : `${abilityTitle(ability)}: no cast in these maps.`)} A cell needs 8 casts to show${against ? `, here over the maps against ${against}` : ''}.`}
                    remove={[{ label: `Remove Ability: ${abilityTitle(ability)}`, run: () => setAbility(undefined) }]}
                  />
                ) : (
                <MapView
                  map={map}
                  points={points}
                  unit="casts"
                  grid={layer.grid}
                  side={side ?? 'both'}
                  onSide={(s) => navigate({ to: '.', search: (x) => ({ ...x, side: s === 'both' ? undefined : s }) })}
                  hover={dot}
                  onHover={setDot}
                  selected={pin}
                  onSelect={setPin}
                  max={Math.max(1, ...all.map((c) => c.count))}
                  defaultMode="heat"
                  className="max-w-[720px]"
                />
                )}
              </Block>
            </div>
            <div data-attn="utility-list" className="min-w-0 [&>section]:h-full">
              <Block title="Which abilities do they use?" sub="Placed utility first. Rounds with a cast, out of all their rounds on the map; click a row to filter the map">
                <div className="mb-4">
                  <Seg label="Class" value={cls} options={CLS_OPTIONS as unknown as readonly (readonly [string, string])[]} onChange={setCls} />
                </div>
                {pin && (
                  <p className="mb-3 text-label text-muted-foreground">
                    Showing the abilities cast in the pinned cell. <button type="button" className="text-accent-text hover:underline" onClick={() => setPin(undefined)}>Show all</button>
                  </p>
                )}
                {visible.length === 0 ? (
                  <Note>No ability for this filter.</Note>
                ) : (
                  <div className="max-h-[640px] overflow-auto">
                    <table className="w-full border-collapse sm:table-fixed">
                      <thead>
                        <tr className="border-b border-border text-left text-label text-muted-foreground">
                          <th className="py-1.5 font-medium">Ability, by</th>
                          <th className="w-[7rem] py-1.5 pl-3 text-right font-medium">Rounds with a cast</th>
                          <th className="w-[7rem] py-1.5 pl-3 text-right font-medium max-sm:hidden">In buy phase</th>
                          <th className="w-[4.5rem] py-1.5 pl-3 text-right font-medium max-sm:hidden">Median, live</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visible.map((r: AbilityRow, i) => (
                          <Fragment key={r.ability}>
                            {(i === 0 || visible[i - 1].cls !== r.cls) && (
                              <tr key={`h-${r.cls}`}>
                                <td colSpan={4} className="pt-3 pb-1 text-label font-medium text-faint">
                                  {heading(r.cls)?.[1]}{heading(r.cls)?.[2] && <span className="font-normal normal-case">, {heading(r.cls)?.[2]}</span>}
                                </td>
                              </tr>
                            )}
                            <tr
                              onMouseEnter={() => setHover(r.ability)}
                              onMouseLeave={() => setHover(undefined)}
                              onClick={() => setAbility(r.ability)}
                              className={cn('cursor-pointer border-b border-border hover:bg-accent', (on === r.ability || ability === r.ability) && 'bg-accent')}
                            >
                              <td className="py-1.5">
                                {/* the row is clickable by mouse; this button is the same action for keyboard and screen readers */}
                                <button
                                  type="button"
                                  aria-label={`Filter by ${abilityTitle(r.ability)}`}
                                  aria-pressed={ability === r.ability}
                                  onFocus={() => setHover(r.ability)}
                                  onBlur={() => setHover(undefined)}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setAbility(r.ability)
                                  }}
                                  className="flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring"
                                >
                                  <AgentIcon name={title(r.agent)} size={22} />
                                  <AbilityIcon ability={r.ability} size={20} />
                                  <span className="block min-w-0 truncate">{abilityTitle(r.ability)}</span>
                                </button>
                                {r.top_player && <span className="block truncate pl-[52px] text-caption text-muted-foreground"><PlayerFlag handle={r.top_player} />{r.top_player}</span>}
                              </td>
                              <td className="pl-3 text-right"><RateText rate={r.rounds} compact /></td>
                              <td className="pl-3 text-right max-sm:hidden"><RateText rate={r.buy_phase} compact /></td>
                              <td className="pl-3 text-right max-sm:hidden">{r.median_t === null ? <span className="text-faint" title="Under 2 maps">none</span> : <><span className="xn">{Math.round(r.median_t)} s</span><span className="block xn">{r.timed.x}/{r.timed.n}</span></>}</td>
                            </tr>
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="mt-3 text-label text-faint">
                  In buy phase: casts before the round goes live, out of the ability's casts. Median, live: seconds after the buy phase, with the casts behind it. The name under each ability: who cast it most.
                </p>
              </Block>
            </div>
          </div>
        </>
      )}
    </>
  )
}

