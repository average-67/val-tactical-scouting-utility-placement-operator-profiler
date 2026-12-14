import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/page-search'
import type { EvalKind, EvalRow, HabitNote, OperatorOut, Rate } from '@/api/generated'
import { useCounters, useHabits, useOperator, useOperatorTiming, useOutline, useOverview, usePlayers, useReference, useSpots, useVeto } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { Answers, callout } from '@/components/scout/answers'
import { noMapWhy } from '@/components/scout/no-map'
import { icon as counterIcon, words as counterWords } from '@/components/scout/counter-lines'
import { AbilityIcon } from '@/components/scout/dash'
import { publishedTotals } from '@/components/scout/totals'
import { FeatureTile, Peek, TileGrid } from '@/components/scout/feature-tile'
import { MapImage } from '@/components/scout/map-image'
import { PageFilters, usePageMap } from '@/components/scout/page-filters'
import { RateText } from '@/components/scout/rate'
import { GapList, HeldStrip, type Sure, SureCards, useGap } from '@/components/scout/start-blocks'
import { PageHead, scopeOf } from '@/components/scout/page-head'
import { useChooseTeam, useTeamList } from '@/components/scout/use-teams'
import { mapTitle, sideWord, title } from '@/lib/format'
import { staleUnlessOk } from '@/lib/query'
import { LABEL } from '@/lib/habits'
import { abilityTitle, cells } from '@/lib/layer'
import { percent, solid } from '@/lib/rate'
import { ok } from '@/lib/api'
import { MAPS } from '@/lib/val-assets'

export const Route = createFileRoute('/teams/$team/')({ validateSearch: pageSearch('window', 'map', 'side', 'opponent'), component: Start })

const Note = ({ children }: { children: React.ReactNode }) => <p className="text-label text-muted-foreground">{children}</p>

/** Start opens on all maps; the other pages keep their own default window. */
const useStart = () => {
  const { team } = Route.useParams()
  const s = Route.useSearch()
  return { ...s, team, window: s.window ?? 'all' }
}

function Crop({ map, u, v, size = 72, zoom = 3 }: { map: string; u: number; v: number; size?: number; zoom?: number }) {
  if (!MAPS.has(map)) return null
  const full = size * zoom
  const at = (p: number) => Math.min(0, Math.max(size - full, size / 2 - p * full))
  return (
    <span role="img" aria-label={`${mapTitle(map)} minimap around the spot`} className="relative block shrink-0 overflow-hidden rounded-md border border-border bg-raised" style={{ width: size, height: size }}>
      <img src={`/val/map-${map}.webp`} alt="" className="absolute max-w-none opacity-80" style={{ width: full, height: full, left: at(u), top: at(v) }} />
      <span className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-2 ring-background" style={{ left: at(u) + u * full, top: at(v) + v * full }} />
    </span>
  )
}

const HELD_LABEL: Partial<Record<EvalKind, string>> = { veto_first_ban: 'First ban repeats in later series', comp: 'Top comp repeats on the same map', spots_own: 'Habit spots repeat in later maps' }

const tested = (notes: HabitNote[] | undefined, key: HabitNote['key']) => notes?.find((n) => n.key === key && n.repeats)
const heldLine = (n: HabitNote, what: string) => `${what} Tested on ${n.maps.toLocaleString('en')} maps of ${n.teams} teams.`

const strongestSide = (o: OperatorOut | undefined) =>
  o && (['defender', 'attacker'] as const).filter((s) => solid(o.hold[s])).sort((a, b) => percent(o.hold[b]) - percent(o.hold[a]))[0]

const evalRow = (rows: EvalRow[] | undefined, kind: EvalKind) => rows?.find((e) => e.kind === kind && e.beats_league && solid(e.hit))

const heldRate = (e: EvalRow, r: Rate): Rate => (e.kind === 'veto_first_ban' ? { ...r, unit: 'series' } : r)
const xn = (r: Rate) => <span className="xn">{r.x}/{r.n}</span>

function useOperatorCard(team: string, window: string, o: OperatorOut | undefined, note: HabitNote | undefined): { card?: Sure; pending: boolean } {
  const map = [...(o?.by_map ?? [])].filter((m) => solid(m.hold)).sort((a, b) => b.hold.x - a.hold.x)[0]?.map
  const timing = useOperatorTiming(team, { map: map ?? '', window }, { query: { enabled: !!map } as never })
  const t = ok(timing.data)
  const outline = ok(useOutline(map ?? '', { query: { enabled: !!map, staleTime: staleUnlessOk(Infinity) } as never }).data)
  const pending = !!map && timing.isPending
  const side = strongestSide(o)
  if (!o || !note || !map || !t || !side || percent(o.hold[side]) < 10) return { pending }
  const top = cells(t.layer).filter((c) => c.side === side).sort((a, b) => b.count - a.count)[0]
  if (!top) return { pending }
  const g = t.layer.grid
  const near = callout(outline, Math.floor(top.v * g) * g + Math.floor(top.u * g), g)
  const card: Sure = {
    key: 'operator',
    visual: <Crop map={map} u={top.u} v={top.v} />,
    sentence: (
      <>
        {o.main_holder ?? 'Their Operator player'} holds the Operator on {sideWord(side)}. On {mapTitle(map)} the spot they use most is {near ? `near ${near}` : 'the one marked'}.
      </>
    ),
    rate: o.hold[side],
    held: heldLine(note, "A team's earlier Operator rounds called its later ones better than the league rate did."),
    to: '/teams/$team/operator',
    map,
    more: 'Open the Operator profile',
  }
  return { card, pending }
}

function Start() {
  const { team, window } = useStart()
  const ovq = useOverview(team, { window })
  const ov = ok(ovq.data)
  const op = useOperator(team, { window })
  const o = ok(op.data)
  const ref = useReference()
  const r = ok(ref.data)
  const { map } = usePageMap(undefined, true, window)
  const hq = useHabits(team, { window, map: map ?? undefined }, { query: { enabled: !!map } as never })
  const comp = ok(hq.data)?.habits.find((h) => h.key === 'comp' && h.repeats && h.comp && solid(h.rate) && percent(h.rate) >= 25)
  const compNote = tested(r?.habit_notes, 'comp')
  const cards: Sure[] = []
  if (comp && compNote && map)
    cards.push({
      key: 'comp',
      visual: (
        <span className="flex -space-x-1.5">
          {comp.comp!.slice(0, 3).map((a) => <AgentIcon key={a} name={title(a)} size={34} />)}
        </span>
      ),
      sentence: <>On {mapTitle(map)} they play {comp.comp!.map(title).join(', ')}.</>,
      rate: comp.rate,
      margin: evalRow(r?.evaluation, 'comp')?.gain ?? 0,
      held: heldLine(compNote, "A team's favourite comp came back in later maps more often than chance."),
      to: '/teams/$team/habits',
      map,
      more: 'Open Habits',
    })
  const operatorCard = useOperatorCard(team, window, o, tested(r?.habit_notes, 'operator'))
  if (operatorCard.card) cards.push(operatorCard.card)
  const vq = useVeto(team, { window })
  const ban = ok(vq.data)?.usual.find((u) => u.action === 'ban' && solid(u.rate))
  const banTest = evalRow(r?.evaluation, 'veto_first_ban')
  if (ban && banTest)
    cards.push({
      key: 'first-ban',
      visual: <MapImage map={ban.map} width={44} height={20} />,
      sentence: <>{mapTitle(ban.map)} is their usual first ban.</>,
      rate: ban.rate,
      margin: banTest.gain ?? 0,
      held: <>Checked on later series: their earlier first ban named the next one in {xn(banTest.hit)}, the league's most common first ban in {xn(banTest.league)}.</>,
      to: '/teams/$team/veto',
      more: 'Open Map veto',
    })
  const sq = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!map } as never })
  const spot = ok(sq.data)?.spots.filter((x) => x.habit === 'theirs' && solid(x.rounds) && solid(x.league)).sort((a, b) => (b.rounds.low ?? 0) - (a.rounds.low ?? 0))[0]
  const spotTest = evalRow(r?.evaluation, 'spots_own')
  if (spot && spotTest && map)
    cards.push({
      key: 'spot',
      visual: <AbilityIcon ability={spot.ability} size={34} />,
      sentence: <>On {mapTitle(map)} they put {title(spot.agent)}'s {abilityTitle(spot.ability).toLowerCase()} on the same spot, on {sideWord(spot.side)}.</>,
      rate: spot.rounds,
      margin: spotTest.gain ?? 0,
      held: (
        <>
          <span className="block">Other teams on this map and side: <RateText rate={spot.league} />.</span>
          <span className="block">Checked on later maps: habit spots found in earlier maps came back in {xn(spotTest.hit)}, other teams' spots in {xn(spotTest.league)}.</span>
        </>
      ),
      to: '/teams/$team/spots',
      map,
      more: 'Open Spots',
    })
  const held = r?.habit_notes.filter((n) => n.repeats) ?? []
  const choose = useChooseTeam()
  const name = useTeamList().name(team)
  const pending = ovq.isPending || op.isPending || ref.isPending || (!!map && (hq.isPending || sq.isPending)) || vq.isPending || operatorCard.pending
  return (
    <>
      <PageHead title={`Scouting ${name}`} scope={scopeOf(ovq.data)}>
        {ov?.record && (
          <span className="text-label text-muted-foreground">
            Series won <RateText rate={ov.record} />
          </span>
        )}
        <button type="button" onClick={choose} className="rounded-md border border-border px-3 py-1.5 text-label font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
          Change team
        </button>
      </PageHead>
      <PageFilters keys={['map', 'side']} scope={scopeOf(ovq.data)} defaultWindow="all" quick />
      <GapList>
        <SureCards cards={cards} pending={pending} />
        <NoCards empty={!pending && cards.length === 0} />
        <Answers window={window} />
        <h2 className="mt-8 text-section font-semibold">Tools</h2>
        <TileGrid>
          <OperatorTile />
          <UtilityTile />
          <CounterTile />
          <BriefTile />
          <PlayersTile />
          <MapsTile />
          <HabitsTile />
          <VetoTile />
          <SpotsTile />
          <MatchupTile />
        </TileGrid>
        {r && r.habit_notes.length > 0 && (
          <HeldStrip
            items={[
              { key: 'habits', label: 'Habits that held up in later maps', ours: <span className="xn">{held.length}/{r.habit_notes.length} habits</span> },
              ...(r.evaluation ?? [])
                .filter((e) => e.kind in HELD_LABEL && !e.hit.hidden && e.hit.n > 0 && !e.league.hidden)
                .map((e) => ({ key: e.kind, label: HELD_LABEL[e.kind]!, ours: <RateText rate={heldRate(e, e.hit)} />, league: <RateText rate={heldRate(e, e.league)} /> })),
            ]}
            note={`Each habit was read on every team's earlier maps, then checked on its later ones. ${held.length ? `Held: ${held.map((n) => `${LABEL[n.key].toLowerCase()}${n.side ? ` on ${sideWord(n.side)}` : ''}`).join(', ')}.` : 'None held.'}`}
          />
        )}
      </GapList>
    </>
  )
}

function NoCards({ empty }: { empty: boolean }) {
  const { window } = Route.useSearch()
  const navigate = Route.useNavigate()
  useGap(
    'sure',
    empty
      ? {
          title: "What we're sure of",
          reason: 'None of their habits repeat often enough in this window to show.',
          fix: window && window !== 'all' ? { label: 'Try all maps', run: () => navigate({ search: (s) => ({ ...s, window: undefined }) }) } : undefined,
        }
      : undefined,
  )
  return null
}

function OperatorTile() {
  const { team, window } = useStart()
  const q = useOperator(team, { window })
  const o = ok(q.data)
  const side = strongestSide(o)
  return (
    <FeatureTile to="/teams/$team/operator" name="Operator" line="Who holds the Operator and the other big guns, where they stand and when." lead empty={!q.isPending && !side}>
      <Peek pending={q.isPending} data={o && side ? { o, side } : undefined}>
        {({ o, side }) => (
          <>
            <div className="text-label text-muted-foreground">{o.main_holder ?? 'Their holder'} holds one on {sideWord(side)}</div>
            <RateText rate={o.hold[side]} className="text-kpi" />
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

function UtilityTile() {
  const { team, window, map, waiting, why } = useTileMap()
  const q = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!map } as never })
  const lead = ok(q.data)?.abilities.filter((r) => r.cls === 'placeable' && solid(r.rounds)).sort((a, b) => b.rounds.x - a.rounds.x)[0]
  const pending = waiting || (!!map && q.isPending)
  return (
    <FeatureTile to="/teams/$team/utility" name="Utility" line="Where their abilities are cast from, and which come down every round." lead empty={!pending && !lead} why={why}>
      <Peek pending={pending} data={lead && map ? { lead, map } : undefined}>
        {({ lead, map }) => (
          <>
            <div className="text-label text-muted-foreground">
              {title(lead.agent)}'s {abilityTitle(lead.ability).toLowerCase()} on {mapTitle(map)}
            </div>
            <RateText rate={lead.rounds} className="text-kpi" />
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

function CounterTile() {
  const { team, window } = useStart()
  const q = useCounters(team, { window })
  const s = ok(q.data)?.suggestions[0]
  return (
    <FeatureTile to="/teams/$team/counters" name="Counters" line="Their strongest habits, each with the plan against it." lead empty={!q.isPending && !s}>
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

function BriefTile() {
  const { team, window } = useStart()
  const q = useOverview(team, { window })
  const ov = ok(q.data)
  return (
    <FeatureTile to="/teams/$team/report" name="Match report" line="One to three printable pages for the desk, light or dark." lead empty={!q.isPending && !ov?.maps.length}>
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

function MapsTile() {
  const { team, window } = useStart()
  const q = useOverview(team, { window })
  const ov = ok(q.data)
  const best = ov?.maps.filter((m) => solid(m.rounds)).sort((a, b) => percent(b.rounds) - percent(a.rounds))[0]
  const totals = ov && publishedTotals(ov.maps, ov.scope.maps)
  return (
    <FeatureTile to="/teams/$team/overview" name="Maps and buys" line="Which maps and buys win rounds." empty={!q.isPending && !ov}>
      <Peek pending={q.isPending} data={totals}>
        {(t) => (
          <>
            <div className="flex flex-wrap items-baseline gap-2"><span className="text-label text-muted-foreground">Maps won{t.maps.suffix}</span><RateText rate={t.maps.rate} /></div>
            {t.maps.note && <Note>{t.maps.note}</Note>}
            {best && <div className="flex items-center gap-2"><MapImage map={best.map} width={44} height={20} /><span>Best: {mapTitle(best.map)}</span><RateText rate={best.rounds} compact /></div>}
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

function PlayersTile() {
  const { team, window } = useStart()
  const q = usePlayers(team, { window })
  const p = ok(q.data)
  const top = p?.players.find((pl) => pl.agents[0])
  return (
    <FeatureTile to="/teams/$team/players" name="Players" line="Who plays which agent." empty={!q.isPending && !top}>
      <Peek pending={q.isPending} data={top}>
        {(pl) => (
          <div className="flex items-center gap-2">
            <AgentIcon name={title(pl.agents[0].agent)} size={22} />
            <span className="min-w-0 flex-1 truncate">{pl.name} on {title(pl.agents[0].agent)}</span>
            <RateText rate={pl.agents[0].maps} compact />
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function HabitsTile() {
  const { team, window, map } = useStart()
  const q = useHabits(team, { window, map })
  const h = ok(q.data)
  const rows = h?.habits.filter((x) => x.key !== 'comp') ?? []
  return (
    <FeatureTile to="/teams/$team/habits" name="Habits" line="How their play differs from the league." empty={!q.isPending && rows.length === 0}>
      <Peek pending={q.isPending} data={rows.length ? rows : undefined}>
        {(rows) => (
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-kpi leading-none font-semibold">{rows.filter((x) => x.repeats).length}/{rows.length}</span>
            <span className="xn">habits repeat from game to game</span>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function VetoTile() {
  const { team, window } = useStart()
  const q = useVeto(team, { window })
  const ban = ok(q.data)?.maps.filter((m) => solid(m.first_bans)).sort((a, b) => b.first_bans.x - a.first_bans.x)[0]
  return (
    <FeatureTile to="/teams/$team/veto" name="Map veto" line="What they ban and pick first." empty={!q.isPending && !ban}>
      <Peek pending={q.isPending} data={ban}>
        {(m) => (
          <div className="flex items-center gap-2">
            <MapImage map={m.map} width={44} height={20} />
            <span>First ban {mapTitle(m.map)}</span>
            <RateText rate={m.first_bans} compact />
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function SpotsTile() {
  const { team, window, map, waiting, why } = useTileMap()
  const q = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!map } as never })
  const d = ok(q.data)
  const pending = waiting || (!!map && q.isPending)
  return (
    <FeatureTile to="/teams/$team/spots" name="Spots" line="Where each ability is cast from, round after round." empty={!pending && !d?.spots.length} why={why}>
      <Peek pending={pending} data={d?.spots.length ? d : undefined}>
        {(s) => (
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-kpi leading-none font-semibold">{s.spots.filter((x) => x.habit === 'theirs').length}/{s.spots.length}</span>
            <span className="xn">spots on {map ? mapTitle(map) : 'the map'} are their own habit</span>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function MatchupTile() {
  const { opponent } = Route.useSearch()
  return (
    <FeatureTile to="/teams/$team/matchup" name="Head to head" line="Their team and yours side by side on one map.">
      <Note>{opponent ? 'Open it to see both teams on the same spots.' : 'Tell us which team you are to compare the two.'}</Note>
    </FeatureTile>
  )
}
