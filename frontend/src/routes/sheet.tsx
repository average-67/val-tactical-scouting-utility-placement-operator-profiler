import { createFileRoute } from '@tanstack/react-router'
import type { SheetMap, Spot } from '@/api/generated'
import { useFilterValues, useSheet } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { AbilityIcon, BarList, SideDot, sumRate } from '@/components/scout/dash'
import { MapImage } from '@/components/scout/map-image'
import { type MapPoint, MapView } from '@/components/scout/map-view'
import { OpponentSelect } from '@/components/scout/pickers'
import { RateText } from '@/components/scout/rate'
import { type Meta, Cover, Paper, Plan, ReportActions, Tendencies, type Tendency, Topic, useReportMeta } from '@/components/scout/report'
import { PageHead, Status } from '@/components/scout/shell'
import { mapTitle } from '@/lib/format'
import { abilityTitle } from '@/lib/layer'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/sheet')({ component: Brief })

const CREDIT = 'Agent, ability, weapon and map images: VALORANT Public Content Catalog, Riot Games.'
const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
const GRID = 20 // cells per side of the spot layer, the same frame the other map pages read

function Brief() {
  const { team, window, opponent } = Route.useSearch()
  const q = useSheet(team, { opponent: opponent ?? '', window }, { query: { enabled: !!opponent } as never })
  const s = q.data?.status === 200 ? q.data.data : undefined
  const filters = useFilterValues(team)
  const meta = useReportMeta(team, opponent, window, filters.data?.status === 200 ? filters.data.data : undefined)
  const pdf = `/api/teams/${team}/sheet.pdf?opponent=${opponent ?? ''}${window ? `&window=${window}` : ''}`
  return (
    <>
      <PageHead>
        <OpponentSelect label="Our team" />
        {opponent && <ReportActions pdf={pdf} />}
      </PageHead>
      {!opponent && <p className="mt-10 text-muted-foreground">Choose our team to build the scouting brief for each map of the series.</p>}
      {opponent && <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? (q.data.data as { code: string }).code : undefined} />}
      {s && s.maps.length === 0 && <p className="mt-10 text-muted-foreground">No map in the predicted pool.</p>}
      {s && s.maps.length > 0 && <Sheet maps={s.maps} meta={meta} />}
    </>
  )
}

const point = (s: Spot, i: number): MapPoint => ({
  id: `${s.cell}${s.ability}${s.side}`,
  u: ((s.cell % GRID) + 0.5) / GRID,
  v: (Math.floor(s.cell / GRID) + 0.5) / GRID,
  weight: s.rounds.x,
  side: s.side,
  agent: s.agent,
  ability: s.ability,
  label: `${title(s.agent)} ${abilityTitle(s.ability)}`,
  rate: s.rounds,
  badge: i + 1,
})

function Sheet({ maps, meta }: { maps: SheetMap[]; meta: Meta }) {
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

  const items: Tendency[] = []
  if (likelyBan)
    items.push({
      icon: <MapImage map={likelyBan.map} width={24} height={24} />,
      lead: `They are likeliest to ban ${mapTitle(likelyBan.map)}.`,
      rest: (
        <>
          Banned in <RateText rate={likelyBan.veto!.bans} />.
        </>
      ),
    })
  if (top)
    items.push({
      icon: <AbilityIcon ability={top.ability} size={24} />,
      lead: `${title(top.agent)} sets up ${abilityTitle(top.ability)} on ${mapTitle(top.map)} before 20 s.`,
      rest: (
        <>
          On {top.side === 'attacker' ? 'attack' : 'defence'} in <RateText rate={top.rounds} />.
        </>
      ),
    })
  if (operators[0]) {
    const m = operators[0]
    items.push({
      icon: <img src="/val/operator.webp" alt="Operator" className="h-5 w-auto" />,
      lead: `${m.operator.main_holder ?? 'A player'} holds the Operator on ${mapTitle(m.map)}.`,
      rest: (
        <>
          Held at the end of the buy phase in <RateText rate={m.operator.hold!} />.
        </>
      ),
    })
  }
  if (bestPlant)
    items.push({
      icon: <MapImage map={bestPlant.map} width={24} height={24} />,
      lead: `Best post-plant record on ${mapTitle(bestPlant.map)}.`,
      rest: (
        <>
          Rounds won after the plant: <RateText rate={bestPlant.post_plant} />.
        </>
      ),
    })
  if (hit)
    items.push({
      icon: <AbilityIcon ability={hit.ability} size={24} />,
      lead: `Their ${abilityTitle(hit.ability)} on ${mapTitle(hit.map)} is a spot our casts reach.`,
      rest: (
        <>
          They cast it there in <RateText rate={hit.hit} />.
        </>
      ),
    })
  else if (bestPistol)
    items.push({
      icon: <MapImage map={bestPistol.map} width={24} height={24} />,
      lead: `Pistol rounds go their way on ${mapTitle(bestPistol.map)}.`,
      rest: (
        <>
          Won: <RateText rate={bestPistol.pistol} />.
        </>
      ),
    })

  return (
    <Paper meta={meta} credit={CREDIT}>
      <Cover
        kicker="Pre-match scouting brief · VALORANT"
        team={meta.team}
        forTeam={meta.opponent}
        hero={top ? <img src={`/val/portrait/${top.agent}.webp`} alt="" /> : undefined}
        facts={[
          { label: 'Window', value: meta.window },
          { label: 'Maps in the pool', value: maps.length },
          { label: 'Rounds analysed', value: rounds.n },
          { label: 'Generated', value: meta.date },
        ]}
      >
        <Tendencies items={items} />
        <Plan
          cols={[
            {
              title: 'Veto',
              sub: 'Share of their vetoed series: ban, pick',
              children: (
                <ul>
                  {maps.map((m) => (
                    <li key={m.map}>
                      <MapImage map={m.map} width={32} height={24} />
                      <span>{mapTitle(m.map)}</span>
                      {m.veto && !m.veto.bans.hidden ? <RateText rate={m.veto.bans} compact /> : <span className="text-faint">—</span>}
                    </li>
                  ))}
                </ul>
              ),
            },
            {
              title: 'Where utility goes',
              sub: 'Setups before 20 s, rounds of the agent',
              children: (
                <ul>
                  {setups.slice(0, 5).map((d) => (
                    <li key={`${d.map}${d.cell}${d.ability}`}>
                      <AbilityIcon ability={d.ability} size={22} />
                      <span className="flex flex-col leading-tight">
                        <span className="truncate">{abilityTitle(d.ability)}</span>
                        <span className="text-caption text-faint">
                          {mapTitle(d.map)} · {d.side === 'attacker' ? 'attack' : 'defence'}
                        </span>
                      </span>
                      <RateText rate={d.rounds} compact />
                    </li>
                  ))}
                </ul>
              ),
            },
            {
              title: 'Operator',
              sub: 'Held at the end of the buy phase',
              children: (
                <ul>
                  {operators.slice(0, 5).map((m) => (
                    <li key={m.map}>
                      <MapImage map={m.map} width={32} height={24} />
                      <span>
                        {mapTitle(m.map)} <span className="text-faint">{m.operator.main_holder}</span>
                      </span>
                      <RateText rate={m.operator.hold!} compact />
                    </li>
                  ))}
                  {operators.length === 0 && <li className="text-faint">No Operator hold with a sample behind it.</li>}
                </ul>
              ),
            },
          ]}
        />
        <div className="rp-block">
          <h2 className="rp-h2">Their top composition by map</h2>
          <ul className="rp-comps">
            {maps.map((m) => (
              <li key={m.map}>
                <MapImage map={m.map} width={32} height={24} />
                <span>{mapTitle(m.map)}</span>
                <span className="flex gap-1">
                  {m.comp.map((a) => (
                    <AgentIcon key={a} name={title(a)} size={22} />
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Cover>

      {maps.map((m) => (
        <MapTopic key={m.map} m={m} />
      ))}
    </Paper>
  )
}

function MapTopic({ m }: { m: SheetMap }) {
  const chip = (f: 'pistol' | 'post_plant' | 'comp') => (m.chips.find((c) => c.field === f)?.repeats ? 'carries to later games' : 'history only')
  const hits = m.counters.filter((c) => c.near.length > 0)
  const points: MapPoint[] = [
    ...m.defaults.map(point),
    ...hits.map((c, i) => ({
      id: `c${c.spot_cell}${c.ability}`,
      u: ((c.spot_cell % GRID) + 0.5) / GRID,
      v: (Math.floor(c.spot_cell / GRID) + 0.5) / GRID,
      weight: c.hit.x,
      side: 'defender',
      ability: c.ability,
      label: `Their ${abilityTitle(c.ability)}`,
      rate: c.hit,
      badge: m.defaults.length + i + 1,
      ring: true,
    })),
  ]
  return (
    <Topic page title={mapTitle(m.map)} sub="Share of rounds, series or maps with x/n; history only means it did not repeat in later games">
      <div>
        <h3>Veto, pistols and post-plant</h3>
        <BarList
          refName="none"
          items={[
            ...(m.veto
              ? [
                  { key: 'b', label: 'Banned', rate: m.veto.bans },
                  { key: 'f', label: 'First ban', rate: m.veto.first_bans },
                  { key: 'p', label: 'Picked', rate: m.veto.picks },
                ]
              : []),
            {
              key: 'pi',
              label: 'Pistol rounds won',
              rate: m.pistol,
              hint: `${chip('pistol')} · `,
            },
            {
              key: 'pp',
              label: 'Won after the plant',
              rate: m.post_plant,
              hint: `${chip('post_plant')} · `,
            },
            ...(m.operator.hold
              ? [
                  {
                    key: 'op',
                    label: m.operator.main_holder ? `Operator, ${m.operator.main_holder}` : 'Operator',
                    rate: m.operator.hold,
                  },
                ]
              : []),
          ]}
        />
        <p className="mt-1 text-caption text-faint">{m.veto ? 'Veto: series of their vetoes.' : 'Fewer than 2 vetoed series: no veto shares.'} Pistol and post-plant: rounds.</p>
        <h3>Top composition</h3>
        <div className="flex items-center gap-1.5">
          {m.comp.length === 0 ? '—' : m.comp.map((a) => <AgentIcon key={a} name={title(a)} size={32} />)}
          <span className="ml-2 text-caption text-faint">{chip('comp')}</span>
        </div>
      </div>
      <div className="rp-mapgrid">
        <div>
          <MapView className="rp-map" map={m.map} points={points} unit="rounds" bare defaultMode="dots" max={Math.max(1, ...points.map((p) => p.weight))} />
          <p className="rp-legend">
            <span className="flex items-center gap-1.5">
              <SideDot side="attacker" />
              attack
            </span>
            <span className="flex items-center gap-1.5">
              <SideDot side="defender" />
              defence
            </span>
            <span>size: rounds, numbers match the lists below; ringed: their defence spots we reach</span>
          </p>
        </div>
        <div>
          <h3>Setups before 20 s, rounds of the agent</h3>
          <ul>
            {m.defaults.map((s, i) => (
              <li key={`${s.cell}${s.ability}${s.side}`} className="rp-row">
                <span className="rp-badge">{i + 1}</span>
                <SideDot side={s.side} />
                <AgentIcon name={title(s.agent)} size={22} />
                <AbilityIcon ability={s.ability} size={22} />
                <span className="flex-1">{abilityTitle(s.ability)}</span>
                <RateText rate={s.rounds} compact />
              </li>
            ))}
            {m.defaults.length === 0 && <li className="rp-row text-muted-foreground">No repeated setup.</li>}
          </ul>
          <h3>Their defence spots and our casts near them</h3>
          <ul>
            {hits.map((c, i) => (
              <li key={`${c.spot_cell}${c.ability}`} className="rp-row flex-wrap">
                <span className="rp-badge">{m.defaults.length + i + 1}</span>
                <AbilityIcon ability={c.ability} size={22} />
                <span>{abilityTitle(c.ability)}</span> <RateText rate={c.hit} compact />
                <span className="ml-auto text-muted-foreground">our casts near: {c.near.map((n) => `${abilityTitle(n.ability)} ${n.count.x}/${n.count.n}`).join(', ')}</span>
              </li>
            ))}
            {hits.length === 0 && <li className="rp-row text-muted-foreground">No cast of ours near their usual spots.</li>}
          </ul>
        </div>
      </div>
    </Topic>
  )
}
