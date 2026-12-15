import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import type { SheetMap } from '@/api/generated'
import { useFilterValues, useOperatorTiming, useSheet } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon, SideDot } from '@/components/shared/icons'
import { MapImage } from '@/components/shared/map-image'
import { MIN_HELD } from '@/lib/game/weapons'
import { useYourTeamOff } from '@/hooks/page-scope'
import { RateText } from '@/components/shared/rate'
import { publishedTotals, roundsFact } from '@/lib/stats/totals'
import {
  type Meta,
  Cover,
  Paper,
  ReportActions,
  Tendencies,
  type Tendency,
  Tile,
  Tiles,
  Topic,
  useReportMeta,
} from '@/components/report/report'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { NotInData, OpponentField, useVersus } from '@/components/teams/team-picker'
import { NOT_IN_DATA } from '@/lib/teams/my-team'
import {
  type BoardDef,
  DragChip,
  Ed,
  Kept,
  ReportEditor,
  type SectionDef,
  Sections,
} from '@/components/report/report-editor'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
import { useChooseTeam, useTeamOption } from '@/hooks/use-teams'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'
import { live, percent, solid } from '@/lib/stats/rate'
import { AGENTS, MAPS, portrait, weaponImage } from '@/lib/game/val-assets'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/report')({
  validateSearch: pageSearch('window', 'vs'),
  component: Report,
})

const CREDIT = 'VALORANT and its images (Public Content Catalog) belong to Riot Games.'
const GRID = 20

function Report() {
  const { team } = Route.useParams()
  const { vs: opponent, window: asked } = Route.useSearch()
  const { missing, title: head } = useVersus()
  const choose = useChooseTeam()
  const { off, ready } = useYourTeamOff()
  const filters = useFilterValues(team)
  const fd = ok(filters.data)
  const wanted = !!opponent || missing
  const q = useSheet(team, { opponent, window: asked }, { query: { enabled: !!team && wanted } })
  const s = ok(q.data)
  const draftWindow = asked ?? (filters.data ? (fd?.meta?.value ?? 'all') : undefined)
  const window = asked ?? s?.scope.window
  const meta = useReportMeta(team, opponent, asked, fd, s?.scope.window)
  return (
    <>
      <PageHead title={head} scope={scopeOf(q.data)}>
        <button
          type="button"
          onClick={choose}
          className="rounded-md border border-border px-2 py-1 text-label hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
          Change their team
        </button>
        <OpponentField off={off} />
        {wanted && <ReportActions ready={!!s} />}
      </PageHead>
      {missing && <NotInData what="this report leaves out where your casts meet theirs." />}
      {!wanted && ready && (
        <NeedOpponent
          off={off}
          missing="If your team is not in the list, the report still works and leaves out where your casts meet theirs."
          what="The match report is a one-page plan for the desk: for each map of the series, their Operator, utility and defaults against your team, ready to edit and print."
        />
      )}
      {wanted && <Status pending={q.isPending} res={q.data} />}
      {s && s.maps.length === 0 && (
        <p className="mt-10 text-muted-foreground">No map in the predicted pool.</p>
      )}
      {s && draftWindow && s.maps.length > 0 && (
        <Sheet
          maps={s.maps}
          meta={opponent ? meta : { ...meta, opponent: 'your team' }}
          team={team}
          opponent={opponent ?? NOT_IN_DATA}
          window={window}
          draftWindow={draftWindow}
        />
      )}
    </>
  )
}

function Sheet({
  maps,
  meta,
  team,
  opponent,
  window,
  draftWindow,
}: {
  maps: SheetMap[]
  meta: Meta
  team: string
  opponent: string
  window?: string
  draftWindow: string
}) {
  const tag = useTeamOption(team)?.tag
  const forTag = useTeamOption(opponent)?.tag
  const rounds = publishedTotals(
    maps.flatMap((m) =>
      m.operator.hold ? [{ map: m.map, maps: m.operator.hold, rounds: m.operator.hold }] : [],
    ),
    0,
  ).rounds
  const likelyBan = [...maps]
    .filter((m) => m.veto && solid(m.veto.bans) && m.veto.bans.x >= 2)
    .sort((a, b) => b.veto!.bans.x - a.veto!.bans.x)[0]
  const bestPlant = [...maps]
    .filter((m) => solid(m.post_plant))
    .sort((a, b) => percent(b.post_plant) - percent(a.post_plant))[0]
  const bestPistol = [...maps]
    .filter((m) => solid(m.pistol))
    .sort((a, b) => percent(b.pistol) - percent(a.pistol))[0]
  const setups = maps
    .flatMap((m) => m.defaults.map((d) => ({ map: m.map, ...d })))
    .filter((d) => solid(d.rounds))
    .sort(
      (a, b) =>
        Number(b.habit === 'theirs') - Number(a.habit === 'theirs') ||
        b.rounds.x / b.rounds.n - a.rounds.x / a.rounds.n,
    )
  const top = setups[0]
  const operators = maps
    .filter((m) => m.operator.hold && solid(m.operator.hold) && m.operator.hold.x >= MIN_HELD)
    .sort(
      (a, b) => b.operator.hold!.x / b.operator.hold!.n - a.operator.hold!.x / a.operator.hold!.n,
    )
  const hit = maps
    .flatMap((m) => m.counters.map((c) => ({ ...c, map: m.map })))
    .filter((c) => c.near.length > 0 && solid(c.hit))[0]

  const BIG_MAP = { width: 72, height: 44 }
  const items: Tendency[] = []
  if (likelyBan)
    items.push({
      icon: <MapImage map={likelyBan.map} {...BIG_MAP} />,
      label: 'Likeliest ban',
      name: mapTitle(likelyBan.map),
      rate: likelyBan.veto!.bans,
      drag: { name: mapTitle(likelyBan.map), kind: 'map' },
    })
  if (top)
    items.push({
      icon: <AbilityIcon ability={top.ability} size={44} />,
      label: `${capitalise(top.agent)}, before 20 s`,
      name: abilityTitle(top.ability),
      sub: `${mapTitle(top.map)}, ${sideWord(top.side)}`,
      rate: top.rounds,
    })
  if (operators[0]) {
    const m = operators[0]
    items.push({
      icon: <img src={weaponImage('operator')} alt="Operator" className="rp-opimg h-11 w-auto" />,
      label: 'Operator holder',
      name: m.operator.main_holder ?? 'A player',
      sub: mapTitle(m.map),
      rate: m.operator.hold!,
    })
  }
  if (bestPlant)
    items.push({
      icon: <MapImage map={bestPlant.map} {...BIG_MAP} />,
      label: 'Best post-plant',
      name: mapTitle(bestPlant.map),
      rate: bestPlant.post_plant,
      drag: { name: mapTitle(bestPlant.map), kind: 'map' },
    })
  if (hit)
    items.push({
      icon: <AbilityIcon ability={hit.ability} size={44} />,
      label: 'Our casts reach',
      name: abilityTitle(hit.ability),
      sub: mapTitle(hit.map),
      rate: hit.hit,
    })
  else if (bestPistol)
    items.push({
      icon: <MapImage map={bestPistol.map} {...BIG_MAP} />,
      label: 'Best pistol rounds',
      name: mapTitle(bestPistol.map),
      rate: bestPistol.pistol,
      drag: { name: mapTitle(bestPistol.map), kind: 'map' },
    })

  const sections: SectionDef[] = [
    {
      id: 'tendencies',
      title: 'Main calls',
      group: 'cover',
      render: () => <Tendencies items={items} />,
    },
    {
      id: 'veto',
      title: 'Veto',
      group: 'cover',
      render: () => (
        <div className="rp-block">
          <Ed
            k="title"
            text="Their veto: share of series a map is banned"
            as="h2"
            className="rp-h2"
          />
          <Tiles>
            {maps
              .filter((m) => m.veto && live(m.veto.bans))
              .map((m) => (
                <Tile
                  key={m.map}
                  k={`veto:${m.map}`}
                  icon={<MapImage map={m.map} {...BIG_MAP} />}
                  name={mapTitle(m.map)}
                  drag={{ name: mapTitle(m.map), kind: 'map' }}
                  sub={
                    m.veto && live(m.veto.picks) ? (
                      <>
                        picked <RateText rate={m.veto.picks} compact />
                      </>
                    ) : undefined
                  }
                  rate={m.veto?.bans}
                />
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
  const board: BoardDef = {
    title: 'Veto and comps',
    noun: 'agent',
    rows: [
      { id: 'bans', label: 'Map bans', kind: 'map', max: 4, items: [] },
      { id: 'picks', label: 'Map picks', kind: 'map', max: 2, items: [] },
      { id: 'decider', label: 'Decider', kind: 'map', max: 1, items: [] },
      ...maps.map((m) => ({
        id: `comp-${m.map}`,
        label: `${mapTitle(m.map)} comp`,
        kind: 'entity' as const,
        max: 5,
        items: [],
      })),
    ],
    entity: [...AGENTS].map((a) => ({
      name: capitalise(a),
      icon: <AgentIcon name={a} size={44} />,
    })),
    map: [...MAPS].map((m) => ({ name: mapTitle(m), icon: <MapImage map={m} {...BIG_MAP} /> })),
  }
  const agents = [
    ...new Set([
      ...maps.flatMap((m) => m.comp),
      ...maps.flatMap((m) => m.defaults.map((d) => d.agent)),
    ]),
  ]
    .map(capitalise)
    .sort()

  return (
    <ReportEditor
      game="val"
      team={team}
      opponent={opponent}
      window={draftWindow}
      sections={sections}
      pool={agents.map((name) => ({ name, icon: <AgentIcon name={name} size={32} /> }))}
      poolLabel="agents"
      board={board}
      maps={maps.map((m) => ({
        id: m.map,
        label: mapTitle(m.map),
        node: <MapImage map={m.map} kind="map" width={280} height={280} />,
      }))}
    >
      <Paper meta={meta} credit={CREDIT} app="Roundbook">
        <Cover
          team={meta.team}
          forTeam={meta.opponent}
          tag={tag}
          forTag={forTag}
          slug={team}
          forSlug={opponent}
          hero={top ? <img src={portrait(top.agent)} alt="" /> : undefined}
          facts={[
            { label: 'Window', value: meta.window },
            { label: 'Maps in the pool', value: `${maps.length} maps` },
            {
              label: `Rounds analysed${rounds.suffix}`,
              value: (
                <>
                  {roundsFact(rounds.rate)}
                  {rounds.note && <span className="rp-note block">{rounds.note}</span>}
                </>
              ),
            },
          ]}
        >
          <Sections group="cover" />
        </Cover>
        <Sections group="later" />
      </Paper>
    </ReportEditor>
  )
}

function MapRow({ m, team, window }: { m: SheetMap; team: string; window?: string }) {
  const timing = useOperatorTiming(team, { map: m.map, window }, { query: { enabled: !!team } })
  const layer = ok(timing.data)?.layer
  const spot = (() => {
    if (!layer) return undefined
    const at = layer.columns.indexOf('cell')
    const c = layer.columns.indexOf('count')
    const sum = new Map<number, number>()
    for (const r of layer.rows) sum.set(r[at], (sum.get(r[at]) ?? 0) + r[c])
    const best = [...sum].sort((a, b) => b[1] - a[1])[0]
    return (
      best && {
        u: ((best[0] % layer.grid) + 0.5) / layer.grid,
        v: (Math.floor(best[0] / layer.grid) + 0.5) / layer.grid,
      }
    )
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
          {m.comp.length === 0 ? (
            <li className="text-faint">no comp yet</li>
          ) : (
            m.comp.map((a) => (
              <li key={a}>
                <DragChip name={capitalise(a)}>
                  <AgentIcon name={capitalise(a)} size={44} />
                </DragChip>
              </li>
            ))
          )}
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
        <div
          className="rp-mini"
          role="img"
          aria-label={`${mapTitle(m.map)} minimap: ${m.defaults.length} setup spots${spot ? ', Operator spot ringed' : ''}`}
        >
          <MapImage map={m.map} kind="map" width={98} height={98} />
          {m.defaults.map((d) => (
            <span
              key={`${d.cell}${d.ability}${d.side}`}
              className="rp-dot"
              style={{
                left: `${(((d.cell % GRID) + 0.5) / GRID) * 100}%`,
                top: `${((Math.floor(d.cell / GRID) + 0.5) / GRID) * 100}%`,
                background: d.side === 'attacker' ? 'var(--side-1)' : 'var(--side-2)',
              }}
            />
          ))}
          {spot && (
            <span
              className="rp-ring"
              style={{ left: `${spot.u * 100}%`, top: `${spot.v * 100}%` }}
            />
          )}
        </div>
        <div>
          <img src={weaponImage('operator')} alt="Operator" className="rp-opimg h-4 w-auto" />
          <strong>{m.operator.main_holder ?? 'Nobody'}</strong>
          {hold && <RateText rate={hold} />}
        </div>
      </div>
    </Kept>
  )
}
