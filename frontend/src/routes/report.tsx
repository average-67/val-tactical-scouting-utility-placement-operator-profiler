import { createFileRoute } from '@tanstack/react-router'
import type { SheetMap } from '@/api/generated'
import { useFilterValues, useOperatorTiming, useSheet } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { AbilityIcon, SideDot, sumRate } from '@/components/scout/dash'
import { MapImage } from '@/components/scout/map-image'
import { OpponentSelect } from '@/components/scout/pickers'
import { RateText } from '@/components/scout/rate'
import { type Meta, Cover, Paper, ReportActions, Tendencies, type Tendency, Tile, Tiles, Topic, useReportMeta } from '@/components/scout/report'
import { NeedOpponent, NOT_IN_DATA, NotInData, useVersus } from '@/components/scout/team-picker'
import { type BoardDef, DragChip, Ed, Kept, ReportEditor, type SectionDef, Sections } from '@/components/scout/report-editor'
import { PageHead, scopeOf, Status, useChooseTeam, useTeamOption } from '@/components/scout/shell'
import { mapTitle } from '@/lib/format'
import { abilityTitle } from '@/lib/layer'
import { percent, solid } from '@/lib/rate'
import { AGENTS, MAPS } from '@/lib/val-assets'

export const Route = createFileRoute('/report')({ component: Brief })

const CREDIT = 'VALORANT and its images (Public Content Catalog) belong to Riot Games.'
const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
const GRID = 20 // cells per side of the spot layer, the same frame the other map pages read

function Brief() {
  const { team, window, opponent } = Route.useSearch()
  const { missing, title: head } = useVersus()
  const choose = useChooseTeam()
  const filters = useFilterValues(team)
  const fd = filters.data?.status === 200 ? filters.data.data : undefined
  // shortcut: /sheet needs an opponent; with the coach's team not in the data a team they met stands in and the casts aimed at it are left out. Upgrade: an optional opponent on /sheet.
  const stand = missing && !window?.startsWith('last-') ? fd?.opponent_maps?.[0]?.team : undefined
  const against = opponent ?? stand
  const q = useSheet(team, { opponent: against ?? '', window }, { query: { enabled: !!against } as never })
  const s = q.data?.status === 200 ? q.data.data : undefined
  const meta = useReportMeta(team, opponent, window, fd)
  return (
    <>
      <PageHead title={head} scope={scopeOf(q.data)}>
        <button type="button" onClick={choose} className="rounded-md border border-border px-2 py-1 text-label hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
          Change their team
        </button>
        <OpponentSelect />
        {against && <ReportActions ready={!!s} />}
      </PageHead>
      {missing && window?.startsWith('last-') && <p className="mt-3 text-muted-foreground">Without your team the report needs a season, event or patch range: Last N maps cannot be read alone here.</p>}
      {missing && <NotInData what="this report leaves out where your casts meet theirs." />}
      {!against && !missing && <NeedOpponent off={window?.startsWith('last-') ? () => 'Not with Last N maps: pick a season, event or patch range first' : undefined} missing="If your team is not in the list, the report still works and leaves out where your casts meet theirs." what="The match report is a one-page plan for the desk: for each map of the series, their Operator, utility and defaults against your team, ready to edit and print." />}
      {against && <Status pending={q.isPending} res={q.data} />}
      {s && s.maps.length === 0 && <p className="mt-10 text-muted-foreground">No map in the predicted pool.</p>}
      {s && s.maps.length > 0 && against && <Sheet maps={opponent ? s.maps : s.maps.map((m) => ({ ...m, counters: [] }))} meta={opponent ? meta : { ...meta, opponent: 'your team' }} team={team} opponent={opponent ?? NOT_IN_DATA} window={window} />}
    </>
  )
}

function Sheet({ maps, meta, team, opponent, window }: { maps: SheetMap[]; meta: Meta; team: string; opponent: string; window?: string }) {
  const tag = useTeamOption(team)?.tag
  const forTag = useTeamOption(opponent)?.tag
  const rounds = sumRate(
    maps.flatMap((m) => (m.operator.hold ? [m.operator.hold] : [])),
    'rounds',
  )
  const likelyBan = [...maps].filter((m) => m.veto && solid(m.veto.bans) && m.veto.bans.x >= 2).sort((a, b) => b.veto!.bans.x - a.veto!.bans.x)[0]
  const bestPlant = [...maps].filter((m) => solid(m.post_plant)).sort((a, b) => percent(b.post_plant) - percent(a.post_plant))[0]
  const bestPistol = [...maps].filter((m) => solid(m.pistol)).sort((a, b) => percent(b.pistol) - percent(a.pistol))[0]
  const setups = maps
    .flatMap((m) => m.defaults.map((d) => ({ map: m.map, ...d })))
    .filter((d) => solid(d.rounds))
    .sort((a, b) => Number(b.habit === 'theirs') - Number(a.habit === 'theirs') || b.rounds.x / b.rounds.n - a.rounds.x / a.rounds.n)
  const top = setups[0]
  const operators = maps
    .filter((m) => m.operator.hold && solid(m.operator.hold) && m.operator.hold.x > 0)
    .sort((a, b) => b.operator.hold!.x / b.operator.hold!.n - a.operator.hold!.x / a.operator.hold!.n)
  const hit = maps.flatMap((m) => m.counters.map((c) => ({ ...c, map: m.map }))).filter((c) => c.near.length > 0 && solid(c.hit))[0]

  const BIG_MAP = { width: 72, height: 44 }
  const items: Tendency[] = []
  if (likelyBan) items.push({ icon: <MapImage map={likelyBan.map} {...BIG_MAP} />, label: 'Likeliest ban', name: mapTitle(likelyBan.map), rate: likelyBan.veto!.bans, drag: { name: mapTitle(likelyBan.map), kind: 'map' } })
  if (top) items.push({ icon: <AbilityIcon ability={top.ability} size={44} />, label: `${title(top.agent)}, before 20 s`, name: abilityTitle(top.ability), sub: `${mapTitle(top.map)}, ${top.side === 'attacker' ? 'attack' : 'defence'}`, rate: top.rounds })
  if (operators[0]) {
    const m = operators[0]
    items.push({ icon: <img src="/val/operator.webp" alt="Operator" className="rp-opimg h-11 w-auto" />, label: 'Operator holder', name: m.operator.main_holder ?? 'A player', sub: mapTitle(m.map), rate: m.operator.hold! })
  }
  if (bestPlant) items.push({ icon: <MapImage map={bestPlant.map} {...BIG_MAP} />, label: 'Best post-plant', name: mapTitle(bestPlant.map), rate: bestPlant.post_plant, drag: { name: mapTitle(bestPlant.map), kind: 'map' } })
  if (hit) items.push({ icon: <AbilityIcon ability={hit.ability} size={44} />, label: 'Our casts reach', name: abilityTitle(hit.ability), sub: mapTitle(hit.map), rate: hit.hit })
  else if (bestPistol) items.push({ icon: <MapImage map={bestPistol.map} {...BIG_MAP} />, label: 'Best pistol rounds', name: mapTitle(bestPistol.map), rate: bestPistol.pistol, drag: { name: mapTitle(bestPistol.map), kind: 'map' } })

  const sections: SectionDef[] = [
    { id: 'tendencies', title: 'Main calls', group: 'cover', render: () => <Tendencies items={items} /> },
    {
      id: 'veto',
      title: 'Veto',
      group: 'cover',
      render: () => (
        <div className="rp-block">
          <Ed k="title" text="Their veto: share of series a map is banned" as="h2" className="rp-h2" />
          <Tiles>
            {maps.filter((m) => m.veto && !m.veto.bans.hidden && m.veto.bans.n > 0).map((m) => (
              <Tile key={m.map} k={`veto:${m.map}`} icon={<MapImage map={m.map} {...BIG_MAP} />} name={mapTitle(m.map)} drag={{ name: mapTitle(m.map), kind: 'map' }} sub={m.veto && !m.veto.picks.hidden && m.veto.picks.n > 0 ? <>picked <RateText rate={m.veto.picks} compact /></> : undefined} rate={m.veto?.bans} />
            ))}
          </Tiles>
        </div>
      ),
    },
    {
      id: 'maps',
      title: 'Maps',
      group: 'later',
      render: () => (
        <Topic page title="Maps: their comp, our setups, the Operator">
          <p className="rp-legend">
            <span className="flex items-center gap-1.5">
              <SideDot side="attacker" />
              attack setup
            </span>
            <span className="flex items-center gap-1.5">
              <SideDot side="defender" />
              defence setup
            </span>
            <span>ring: where the Operator is held</span>
          </p>
          <ul>
            {maps.map((m) => (
              <MapRow key={m.map} m={m} team={team} window={window} />
            ))}
          </ul>
        </Topic>
      ),
    },
  ]
  // The veto and a comp row for every map of their pool; the coach searches the whole map and agent catalog.
  const board: BoardDef = {
    title: 'Veto and comps',
    noun: 'agent',
    rows: [
      { id: 'bans', label: 'Map bans', kind: 'map', max: 4, items: [] },
      { id: 'picks', label: 'Map picks', kind: 'map', max: 2, items: [] },
      { id: 'decider', label: 'Decider', kind: 'map', max: 1, items: [] },
      ...maps.map((m) => ({ id: `comp-${m.map}`, label: `${mapTitle(m.map)} comp`, kind: 'entity' as const, max: 5, items: [] })),
    ],
    entity: [...AGENTS].map((a) => ({ name: title(a), icon: <AgentIcon name={a} size={44} /> })),
    map: [...MAPS].map((m) => ({ name: mapTitle(m), icon: <MapImage map={m} {...BIG_MAP} /> })),
  }
  const agents = [...new Set([...maps.flatMap((m) => m.comp), ...maps.flatMap((m) => m.defaults.map((d) => d.agent))])].map(title).sort()

  return (
    <ReportEditor
      game="val"
      team={team}
      opponent={opponent}
      window={window}
      sections={sections}
      pool={agents.map((name) => ({ name, icon: <AgentIcon name={name} size={32} /> }))}
      poolLabel="agents"
      board={board}
      maps={maps.map((m) => ({ id: m.map, label: mapTitle(m.map), node: <MapImage map={m.map} kind="map" width={280} height={280} /> }))}
    >
      <Paper meta={meta} credit={CREDIT} app="Roundbook">
        <Cover
          kicker="Match report · VALORANT"
          team={meta.team}
          forTeam={meta.opponent}
          tag={tag}
          forTag={forTag}
          hero={top ? <img src={`/val/portrait/${top.agent}.webp`} alt="" /> : undefined}
          facts={[
            { label: 'Window', value: meta.window },
            { label: 'Maps in the pool', value: `${maps.length} maps` },
            { label: 'Rounds analysed', value: `${rounds.n} rounds` },
          ]}
        >
          <Sections group="cover" />
        </Cover>
        <Sections group="later" />
      </Paper>
    </ReportEditor>
  )
}


/** One map: a mini map with our setup dots and the Operator ring, the top comp, the setups and the holder. */
function MapRow({ m, team, window }: { m: SheetMap; team: string; window?: string }) {
  const timing = useOperatorTiming(team, { map: m.map, window }, { query: { enabled: true } as never })
  const layer = timing.data?.status === 200 ? timing.data.data.layer : undefined
  // the cell where the Operator holder stood most seconds
  const spot = (() => {
    if (!layer) return undefined
    const at = layer.columns.indexOf('cell')
    const c = layer.columns.indexOf('count')
    const sum = new Map<number, number>()
    for (const r of layer.rows) sum.set(r[at], (sum.get(r[at]) ?? 0) + r[c])
    const best = [...sum].sort((a, b) => b[1] - a[1])[0]
    return best && { u: ((best[0] % layer.grid) + 0.5) / layer.grid, v: (Math.floor(best[0] / layer.grid) + 0.5) / layer.grid }
  })()
  const hold = m.operator.hold
  return (
    <Kept corner k={`map:${m.map}`} className="rp-maprow">
      <div className="rp-mapname">
        <MapImage map={m.map} width={100} height={60} />
        <span>{mapTitle(m.map)}</span>
      </div>
      <div>
        <ul className="rp-agents">
          {m.comp.length === 0 ? <li className="text-faint">no comp yet</li> : m.comp.map((a) => <li key={a}><DragChip name={title(a)}><AgentIcon name={title(a)} size={44} /></DragChip></li>)}
        </ul>
        <ul className="rp-setups">
          {m.defaults.slice(0, 2).map((d) => (
            <li key={`${d.cell}${d.ability}${d.side}`}>
              <SideDot side={d.side} />
              <AbilityIcon ability={d.ability} size={24} />
              <span>{abilityTitle(d.ability)}</span>
              <RateText rate={d.rounds} />
            </li>
          ))}
        </ul>
      </div>
      <div className="rp-op">
        <div className="rp-mini" role="img" aria-label={`${mapTitle(m.map)} minimap: ${m.defaults.length} setup spots${spot ? ", Operator spot ringed" : ""}`}>
          <MapImage map={m.map} kind="map" width={98} height={98} />
          {m.defaults.map((d) => (
            <span key={`${d.cell}${d.ability}${d.side}`} className="rp-dot" style={{ left: `${(((d.cell % GRID) + 0.5) / GRID) * 100}%`, top: `${((Math.floor(d.cell / GRID) + 0.5) / GRID) * 100}%`, background: d.side === 'attacker' ? 'var(--side-1)' : 'var(--side-2)' }} />
          ))}
          {spot && <span className="rp-ring" style={{ left: `${spot.u * 100}%`, top: `${spot.v * 100}%` }} />}
        </div>
        <div>
          <img src="/val/operator.webp" alt="Operator" className="rp-opimg h-4 w-auto" />
          <strong>{m.operator.main_holder ?? 'Nobody'}</strong>
          {hold && <RateText rate={hold} />}
        </div>
      </div>
    </Kept>
  )
}
