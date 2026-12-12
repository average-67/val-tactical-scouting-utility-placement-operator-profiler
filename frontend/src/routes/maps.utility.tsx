import { PlayerFlag } from '@/components/scout/player-flag'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Fragment, useState } from 'react'
import { useMapsUtility, useSpots } from '@/api/generated'
import type { AbilityRow, Rate } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { AbilityIcon, Block, KpiStrip, Note, Seg, Verdict } from '@/components/scout/dash'
import type { Line } from '@/components/scout/dash'
import { MapView } from '@/components/scout/map-view'
import type { MapPoint } from '@/components/scout/map-view'
import { useMapOrDefault } from '@/components/scout/pickers'
import { RateText } from '@/components/scout/rate'
import { PageHead } from '@/components/scout/shell'
import { Kpi } from '@/components/scout/viz'
import { csv, mapTitle } from '@/lib/format'
import { abilityTitle, cells } from '@/lib/layer'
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
  const { team, window, map: mapParam, side, against: opponent, agent: agentParam, player: playerParam, ability } = Route.useSearch()
  const [agent, player] = [csv(agentParam), csv(playerParam)]
  const navigate = useNavigate()
  const map = useMapOrDefault(team, window, mapParam)
  const enabled = { query: { enabled: !!map } as never }
  const q = useMapsUtility(team, { map: map ?? '', window, opponent }, enabled)
  const sp = useSpots(team, { map: map ?? '', window }, enabled)
  const layer = q.data?.status === 200 ? q.data.data : undefined
  const rowsAll = sp.data?.status === 200 ? sp.data.data.abilities : []
  const [cls, setCls] = useState<string>('all')
  const [hover, setHover] = useState<string>()
  const [pin, setPin] = useState<string>()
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
  return (
    <>
      <PageHead
        filters={['against', 'map', 'side', 'agent', 'player', 'ability']}
        required={['map']}
        abilities={rowsAll.map((r) => ({ value: r.ability, label: abilityTitle(r.ability), count: r.rounds.x })).sort((a, b) => a.label.localeCompare(b.label))}
      />
      {q.data && q.data.status !== 200 && <p className="mt-10 text-muted-foreground">No utility casts on this map in this window.</p>}
      {layer && map && (
        <>
                      <Verdict
          compact
              question={`Where does their utility go on ${mapTitle(map)}?`}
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
          <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div data-attn="utility-map" className="min-w-0 [&>section]:h-full">
              <Block title="Where do they cast from?" sub="Where the caster stood, not where the ability landed; cells with 8 or more casts. Size is the casts there, hover a row of the list to see only its casts">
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
                    <table className="w-full min-w-[500px] whitespace-nowrap border-collapse">
                      <thead>
                        <tr className="border-b border-border text-left text-label text-muted-foreground">
                          <th className="py-1.5 font-medium">Ability</th>
                          <th className="py-1.5 text-right font-medium">Rounds with a cast</th>
                          <th className="py-1.5 text-right font-medium">In buy phase</th>
                          <th className="py-1.5 text-right font-medium">Median, live</th>
                          <th className="py-1.5 pl-3 font-medium">By</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visible.map((r: AbilityRow, i) => (
                          <Fragment key={r.ability}>
                            {(i === 0 || visible[i - 1].cls !== r.cls) && (
                              <tr key={`h-${r.cls}`}>
                                <td colSpan={5} className="pt-3 pb-1 text-caption font-medium tracking-wide text-faint uppercase">
                                  {heading(r.cls)?.[1]} {heading(r.cls)?.[2] && <span className="font-normal normal-case">· {heading(r.cls)?.[2]}</span>}
                                </td>
                              </tr>
                            )}
                            <tr
                              tabIndex={0}
                              onMouseEnter={() => setHover(r.ability)}
                              onMouseLeave={() => setHover(undefined)}
                              onFocus={() => setHover(r.ability)}
                              onBlur={() => setHover(undefined)}
                              onClick={() => navigate({ to: '.', search: (x) => ({ ...x, ability: x.ability === r.ability ? undefined : r.ability }) })}
                              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && navigate({ to: '.', search: (x) => ({ ...x, ability: x.ability === r.ability ? undefined : r.ability }) })}
                              className={cn('h-10 cursor-pointer border-b border-border focus-visible:outline-2 focus-visible:outline-ring', (on === r.ability || ability === r.ability) && 'bg-accent')}
                            >
                              <td>
                                <span className="flex items-center gap-2">
                                  <AgentIcon name={title(r.agent)} size={22} />
                                  <AbilityIcon ability={r.ability} size={20} />
                                  <span className="truncate">{abilityTitle(r.ability)}</span>
                                </span>
                              </td>
                              <td className="text-right"><RateText rate={r.rounds} compact /></td>
                              <td className="text-right"><RateText rate={r.buy_phase} compact /></td>
                              <td className="text-right">{r.median_t === null ? <span className="text-faint" title="Under 2 maps">—</span> : <span className="xn">{Math.round(r.median_t)} s</span>}{r.median_t !== null && <span className="xn"> {r.timed.x}/{r.timed.n}</span>}</td>
                              <td className="pl-3 text-muted-foreground"><PlayerFlag handle={r.top_player} />{r.top_player}</td>
                            </tr>
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="mt-3 text-label text-faint">
                  In buy phase: casts before the round goes live, out of the ability's casts. Median, live: seconds after the buy phase, with the casts behind it.
                </p>
              </Block>
            </div>
          </div>
        </>
      )}
    </>
  )
}
