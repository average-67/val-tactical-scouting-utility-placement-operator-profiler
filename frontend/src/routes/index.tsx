import { createFileRoute } from '@tanstack/react-router'
import type { HabitNote, OperatorOut } from '@/api/generated'
import { useCounters, useHabits, useOperator, useOperatorTiming, useOutline, useOverview, usePlayers, useReference, useSpots, useVeto } from '@/api/generated'
import { AgentIcon } from '@/components/scout/agent-icon'
import { Answers, callout } from '@/components/scout/answers'
import { icon as counterIcon, words as counterWords } from '@/components/scout/counter-lines'
import { sumRate } from '@/components/scout/dash'
import { FeatureTile, Peek, TileGrid } from '@/components/scout/feature-tile'
import { MapImage } from '@/components/scout/map-image'
import { useMapOrDefault } from '@/components/scout/pickers'
import { PageFilters } from '@/components/scout/page-filters'
import { RateText } from '@/components/scout/rate'
import { GapList, HeldStrip, type Sure, SureCards, useGap } from '@/components/scout/start-blocks'
import { PageHead, scopeOf, useChooseTeam, useTeamOptions } from '@/components/scout/shell'
import { mapTitle } from '@/lib/format'
import { LABEL } from '@/lib/habits'
import { abilityTitle, cells } from '@/lib/layer'
import { percent, solid } from '@/lib/rate'
import { MAPS } from '@/lib/val-assets'

export const Route = createFileRoute('/')({ component: Start })

const ok = <T extends { status: number; data: unknown }>(r?: T) => (r?.status === 200 ? (r.data as Extract<T, { status: 200 }>['data']) : undefined)
const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
const Note = ({ children }: { children: React.ReactNode }) => <p className="text-label text-muted-foreground">{children}</p>
const SIDE = { attacker: 'attack', defender: 'defence' } as const

/** Start opens on all maps; the other pages keep their own default window. */
const useStart = () => {
  const s = Route.useSearch()
  return { ...s, window: s.window ?? 'all' }
}

/** The minimap cut around one cell, with a dot on it: where exactly, without naming more than the callouts we have. */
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

const tested = (notes: HabitNote[] | undefined, key: HabitNote['key']) => notes?.find((n) => n.key === key && n.repeats)
const heldLine = (n: HabitNote, what: string) => `${what} Tested on ${n.maps.toLocaleString('en')} maps of ${n.teams} teams.`

/** The Operator card: who holds it, on the side they hold it most, and where on their busiest Operator map. */
function useOperatorCard(team: string, window: string, o: OperatorOut | undefined, note: HabitNote | undefined): Sure | undefined {
  const map = [...(o?.by_map ?? [])].filter((m) => solid(m.hold)).sort((a, b) => b.hold.x - a.hold.x)[0]?.map
  const t = ok(useOperatorTiming(team, { map: map ?? '', window }, { query: { enabled: !!map } as never }).data)
  const outline = ok(useOutline(map ?? '', { query: { enabled: !!map, staleTime: Infinity } as never }).data)
  if (!o || !note || !map || !t) return undefined
  const side = (['defender', 'attacker'] as const).filter((s) => solid(o.hold[s])).sort((a, b) => percent(o.hold[b]) - percent(o.hold[a]))[0]
  if (!side || percent(o.hold[side]) < 10) return undefined
  const top = cells(t.layer).filter((c) => c.side === side).sort((a, b) => b.count - a.count)[0]
  if (!top) return undefined
  const g = t.layer.grid
  const near = callout(outline, Math.floor(top.v * g) * g + Math.floor(top.u * g), g)
  return {
    key: 'operator',
    visual: <Crop map={map} u={top.u} v={top.v} />,
    sentence: (
      <>
        {o.main_holder ?? 'Their Operator player'} holds the Operator on {SIDE[side]}. On {mapTitle(map)} the spot they use most is {near ? `near ${near}` : 'the one marked'}.
      </>
    ),
    rate: o.hold[side],
    held: heldLine(note, "A team's earlier Operator rounds called its later ones better than the league rate did."),
    to: '/operator',
    more: 'Open the Operator profile',
  }
}

function Start() {
  const { team, window, map: mapParam } = useStart()
  const ovq = useOverview(team, { window })
  const ov = ok(ovq.data)
  const op = useOperator(team, { window })
  const o = ok(op.data)
  const ref = useReference()
  const r = ok(ref.data)
  const map = useMapOrDefault(team, window, mapParam)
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
      held: heldLine(compNote, "A team's favourite comp came back in later maps more often than chance."),
      to: '/habits',
      more: 'Open Habits',
    })
  const opCard = useOperatorCard(team, window, o, tested(r?.habit_notes, 'operator'))
  if (opCard) cards.push(opCard)
  const held = r?.habit_notes.filter((n) => n.repeats) ?? []
  const choose = useChooseTeam()
  const name = useTeamOptions().find((t) => t.slug === team)?.name ?? team
  const pending = ovq.isPending || op.isPending || ref.isPending || (!!map && hq.isPending)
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
            items={[{ key: 'habits', label: 'Habits that held up in later maps', ours: <span className="xn">{held.length}/{r.habit_notes.length} habits</span> }]}
            note={`Each habit was read on every team's earlier maps, then checked on its later ones. ${held.length ? `Held: ${held.map((n) => `${LABEL[n.key].toLowerCase()}${n.side ? ` on ${SIDE[n.side]}` : ''}`).join(', ')}.` : 'None held.'}`}
          />
        )}
      </GapList>
    </>
  )
}

/** No tested finding is strong enough: that goes to the end, with the way to widen the window. */
function NoCards({ empty }: { empty: boolean }) {
  const { window } = Route.useSearch()
  const navigate = Route.useNavigate()
  useGap(
    'sure',
    empty
      ? {
          title: "What we're sure of",
          reason: 'No comp or Operator habit of theirs repeats often enough in this window to stand behind.',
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
  // the side the card names too: the higher published rate
  const side = o && (['defender', 'attacker'] as const).filter((s) => solid(o.hold[s])).sort((a, b) => percent(o.hold[b]) - percent(o.hold[a]))[0]
  return (
    <FeatureTile to="/operator" name="Operator" line="Who holds the Operator and the other big guns, where they stand and when." lead empty={!q.isPending && !side}>
      <Peek pending={q.isPending} data={o && side ? { o, side } : undefined}>
        {({ o, side }) => (
          <>
            <div className="text-label text-muted-foreground">{o.main_holder ?? 'Their holder'} holds one on {SIDE[side]}</div>
            <RateText rate={o.hold[side]} className="text-kpi" />
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

function UtilityTile() {
  const { team, window, map: mapParam } = useStart()
  const map = useMapOrDefault(team, window, mapParam)
  const q = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!map } as never })
  const lead = ok(q.data)?.abilities.filter((r) => r.cls === 'placeable' && solid(r.rounds)).sort((a, b) => b.rounds.x - a.rounds.x)[0]
  const pending = !map || q.isPending
  return (
    <FeatureTile to="/maps/utility" name="Utility" line="Where their abilities are cast from, and which come down every round." lead empty={!pending && !lead}>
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
    <FeatureTile to="/counters" name="Counters" line="Their strongest habits, each with the plan against it." lead empty={!q.isPending && !s}>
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
    <FeatureTile to="/report" name="Match report" line="One to three printable pages for the desk, light or dark." lead empty={!q.isPending && !ov?.maps.length}>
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
  return (
    <FeatureTile to="/overview" name="Maps and buys" line="Which maps and buys win rounds." empty={!q.isPending && !ov}>
      <Peek pending={q.isPending} data={ov}>
        {(d) => (
          <>
            <div className="flex flex-wrap items-baseline gap-2"><span className="text-label text-muted-foreground">Maps won</span><RateText rate={sumRate(d.maps.map((m) => m.maps), 'maps')} /></div>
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
    <FeatureTile to="/players" name="Players" line="Who plays which agent." empty={!q.isPending && !top}>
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
    <FeatureTile to="/habits" name="Habits" line="How their play differs from the league." empty={!q.isPending && rows.length === 0}>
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
    <FeatureTile to="/veto" name="Map veto" line="What they ban and pick first." empty={!q.isPending && !ban}>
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
  const { team, window, map: mapParam } = useStart()
  const map = useMapOrDefault(team, window, mapParam)
  const q = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!map } as never })
  const d = ok(q.data)
  const pending = !map || q.isPending
  return (
    <FeatureTile to="/spots" name="Spots" line="Where each ability is cast from, round after round." empty={!pending && !d?.spots.length}>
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
    <FeatureTile to="/matchup" name="Head to head" line="Their team and yours side by side on one map.">
      <Note>{opponent ? 'Open it to see both teams on the same spots.' : 'Tell us which team you are to compare the two.'}</Note>
    </FeatureTile>
  )
}
