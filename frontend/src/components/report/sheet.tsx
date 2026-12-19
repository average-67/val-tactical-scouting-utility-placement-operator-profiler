import type { SheetMap } from '@/api/generated'
import { Side, Evidence, Weapon } from '@/api/generated'
import { useMapsOperator } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon, SideDot } from '@/components/shared/icons'
import { MapImage } from '@/components/shared/map-image'
import { MIN_HELD } from '@/lib/game/weapons'
import { RateText } from '@/components/shared/rate'
import { publishedTotals, roundsFact } from '@/lib/stats/totals'
import { type Meta, Cover, Paper, Tendencies, type Tendency, Tile, Tiles, Topic } from './report'
import {
  type BoardDef,
  DragChip,
  Ed,
  Kept,
  ReportEditor,
  type SectionDef,
  Sections,
} from './report-editor'
import { useTeamOption } from '@/hooks/use-teams'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'
import { live, percent, solid } from '@/lib/stats/rate'
import { AGENTS, MAPS, MapImageKind, portrait, weaponImage } from '@/lib/game/val-assets'
import { SlotKind } from '@/lib/report/report-store'
import { ok } from '@/lib/query/api'

const CREDIT = 'VALORANT and its images (Public Content Catalog) belong to Riot Games.'
const GRID = 20

type SheetProps = {
  maps: SheetMap[]
  meta: Meta
  team: string
  opponent?: string
  draftOpponent: string | null
  window?: string
  draftWindow: string
}

export function Sheet({
  maps,
  meta,
  team,
  opponent,
  draftOpponent,
  window,
  draftWindow,
}: SheetProps) {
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
    .filter((m) => solid(m.post_plant.rate))
    .sort((a, b) => percent(b.post_plant.rate) - percent(a.post_plant.rate))[0]
  const bestPistol = [...maps]
    .filter((m) => solid(m.pistol.rate))
    .sort((a, b) => percent(b.pistol.rate) - percent(a.pistol.rate))[0]
  const setups = maps
    .flatMap((m) => m.defaults.map((d) => ({ map: m.map, ...d })))
    .filter((d) => solid(d.rounds))
    .sort(
      (a, b) =>
        Number(b.evidence === Evidence.repeats) - Number(a.evidence === Evidence.repeats) ||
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
    .filter((c) => c.clear_with.length > 0 && solid(c.hit))[0]

  const BIG_MAP = { width: 72, height: 44 }
  const items: Tendency[] = []
  if (likelyBan)
    items.push({
      icon: <MapImage map={likelyBan.map} {...BIG_MAP} />,
      label: 'Likeliest ban',
      name: mapTitle(likelyBan.map),
      rate: likelyBan.veto!.bans,
      drag: { name: mapTitle(likelyBan.map), kind: SlotKind.map },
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
      icon: (
        <img src={weaponImage(Weapon.operator)} alt="Operator" className="rp-opimg h-11 w-auto" />
      ),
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
      rate: bestPlant.post_plant.rate,
      drag: { name: mapTitle(bestPlant.map), kind: SlotKind.map },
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
      rate: bestPistol.pistol.rate,
      drag: { name: mapTitle(bestPistol.map), kind: SlotKind.map },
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
                  drag={{ name: mapTitle(m.map), kind: SlotKind.map }}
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
              <SideDot side={Side.attacker} />
              attack setup
            </span>
            <span className="flex items-center gap-1.5">
              <SideDot side={Side.defender} />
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
      { id: 'bans', label: 'Map bans', kind: SlotKind.map, max: 4, items: [] },
      { id: 'picks', label: 'Map picks', kind: SlotKind.map, max: 2, items: [] },
      { id: 'decider', label: 'Decider', kind: SlotKind.map, max: 1, items: [] },
      ...maps.map((m) => ({
        id: `comp-${m.map}`,
        label: `${mapTitle(m.map)} comp`,
        kind: SlotKind.entity,
        max: 5,
        items: [],
      })),
    ],
    entity: [...AGENTS].map((a) => ({
      name: capitalise(a),
      icon: <AgentIcon name={a} size={44} />,
    })),
    map: [...MAPS].map((m) => ({
      name: mapTitle(m),
      icon: <MapImage map={m} {...BIG_MAP} />,
    })),
  }
  const agents = [
    ...new Set([
      ...maps.flatMap((m) => m.comp?.comp ?? []),
      ...maps.flatMap((m) => m.defaults.map((d) => d.agent)),
    ]),
  ]
    .map(capitalise)
    .sort()

  return (
    <ReportEditor
      game="val"
      team={team}
      opponent={draftOpponent}
      window={draftWindow}
      sections={sections}
      pool={agents.map((name) => ({
        name,
        icon: <AgentIcon name={name} size={32} />,
      }))}
      poolLabel="agents"
      board={board}
      maps={maps.map((m) => ({
        id: m.map,
        label: mapTitle(m.map),
        node: <MapImage map={m.map} kind={MapImageKind.map} width={280} height={280} />,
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

type MapRowProps = { m: SheetMap; team: string; window?: string }

function MapRow({ m, team, window }: MapRowProps) {
  const timing = useMapsOperator(team, { map: m.map, window }, { query: { enabled: !!team } })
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
          {!m.comp?.comp?.length ? (
            <li className="text-faint">no comp yet</li>
          ) : (
            m.comp.comp.map((a) => (
              <li key={a}>
                <DragChip name={capitalise(a)}>
                  <AgentIcon name={capitalise(a)} size={44} />
                </DragChip>
              </li>
            ))
          )}
        </ul>
        <ul className="rp-setups">
          {m.defaults.slice(0, 2).map((d, i) => (
            <li key={`${d.cell}${d.ability}${d.side}${i}`}>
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
          <MapImage map={m.map} kind={MapImageKind.map} width={98} height={98} />
          {m.defaults.map((d, i) => (
            <span
              key={`${d.cell}${d.ability}${d.side}${i}`}
              className="rp-dot"
              style={{
                left: `${(((d.cell % GRID) + 0.5) / GRID) * 100}%`,
                top: `${((Math.floor(d.cell / GRID) + 0.5) / GRID) * 100}%`,
                background: d.side === Side.attacker ? 'var(--side-1)' : 'var(--side-2)',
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
          <img src={weaponImage(Weapon.operator)} alt="Operator" className="rp-opimg h-4 w-auto" />
          <strong>{m.operator.main_holder ?? 'Nobody'}</strong>
          {hold && <RateText rate={hold} />}
        </div>
      </div>
    </Kept>
  )
}
