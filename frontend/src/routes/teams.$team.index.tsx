import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import type { HabitNote, OperatorOut, Rate } from '@/api/generated'
import {
  useHabits,
  useOperator,
  useOperatorTiming,
  useOutline,
  useOverview,
  useReference,
  useSpots,
  useVeto,
} from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Answers, callout } from '@/components/start/answers'
import { AbilityIcon } from '@/components/shared/icons'
import { TileGrid } from '@/components/start/feature-tile'
import { MapImage } from '@/components/shared/map-image'
import { PageFilters } from '@/components/filters/page-filters'
import { usePageMap } from '@/hooks/page-scope'
import { RateText } from '@/components/shared/rate'
import { GapList, HeldStrip, type Sure, SureCards, useGap } from '@/components/start/start-blocks'
import { PageHead, scopeOf } from '@/components/page-head/page-head'
import {
  BriefTile,
  CounterTile,
  HabitsTile,
  MapsTile,
  MatchupTile,
  OperatorTile,
  PlayersTile,
  SpotsTile,
  UtilityTile,
  VetoTile,
} from '@/components/start/start-tiles'
import { useChooseTeam, useTeamList } from '@/hooks/use-teams'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { staleUnlessOk } from '@/lib/query/query'
import { abilityTitle, cells } from '@/lib/map/layer'
import { percent } from '@/lib/stats/rate'
import { ok } from '@/lib/query/api'
import {
  heldLine,
  heldNote,
  heldNotes,
  heldRate,
  heldRows,
  HELD_LABEL,
  evalRow,
  pickBan,
  pickComp,
  pickOperatorMap,
  pickSpot,
  strongestSide,
  tested,
} from '@/lib/stats/start-cards'
import { useStart } from '@/hooks/use-start'
import { mapImage, MAPS } from '@/lib/game/val-assets'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch('window', 'map', 'side', 'vs'),
  component: Start,
})

function Crop({
  map,
  u,
  v,
  size = 72,
  zoom = 3,
}: {
  map: string
  u: number
  v: number
  size?: number
  zoom?: number
}) {
  if (!MAPS.has(map)) return null
  const full = size * zoom
  const at = (p: number) => Math.min(0, Math.max(size - full, size / 2 - p * full))
  return (
    <span
      role="img"
      aria-label={`${mapTitle(map)} minimap around the spot`}
      className="relative block shrink-0 overflow-hidden rounded-md border border-border bg-raised"
      style={{ width: size, height: size }}
    >
      <img
        src={mapImage(map)}
        alt=""
        className="absolute max-w-none opacity-80"
        style={{ width: full, height: full, left: at(u), top: at(v) }}
      />
      <span
        className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-2 ring-background"
        style={{ left: at(u) + u * full, top: at(v) + v * full }}
      />
    </span>
  )
}

const xn = (r: Rate) => (
  <span className="xn">
    {r.x}/{r.n}
  </span>
)

function useOperatorCard(
  team: string,
  window: string,
  o: OperatorOut | undefined,
  note: HabitNote | undefined,
): { card?: Sure; pending: boolean } {
  const map = pickOperatorMap(o)
  const timing = useOperatorTiming(
    team,
    { map: map ?? '', window },
    { query: { enabled: !!team && !!map } },
  )
  const t = ok(timing.data)
  const outline = ok(
    useOutline(map ?? '', { query: { enabled: !!map, staleTime: staleUnlessOk(Infinity) } }).data,
  )
  const pending = !!map && timing.isPending
  const side = strongestSide(o)
  if (!o || !note || !map || !t || !side || percent(o.hold[side]) < 10) return { pending }
  const top = cells(t.layer)
    .filter((c) => c.side === side)
    .sort((a, b) => b.count - a.count)[0]
  if (!top) return { pending }
  const g = t.layer.grid
  const near = callout(outline, Math.floor(top.v * g) * g + Math.floor(top.u * g), g)
  const card: Sure = {
    key: 'operator',
    visual: <Crop map={map} u={top.u} v={top.v} />,
    sentence: (
      <>
        {o.main_holder ?? 'Their Operator player'} holds the Operator on {sideWord(side)}. On{' '}
        {mapTitle(map)} the spot they use most is {near ? `near ${near}` : 'the one marked'}.
      </>
    ),
    rate: o.hold[side],
    held: heldLine(
      note,
      "A team's earlier Operator rounds called its later ones better than the league rate did.",
    ),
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
  const hq = useHabits(
    team,
    { window, map: map ?? undefined },
    { query: { enabled: !!team && !!map } },
  )
  const comp = pickComp(ok(hq.data)?.habits)
  const compNote = tested(r?.habit_notes, 'comp')
  const cards: Sure[] = []
  if (comp && compNote && map)
    cards.push({
      key: 'comp',
      visual: (
        <span className="flex -space-x-1.5">
          {comp.comp!.slice(0, 3).map((a) => (
            <AgentIcon key={a} name={capitalise(a)} size={34} />
          ))}
        </span>
      ),
      sentence: (
        <>
          On {mapTitle(map)} they play {comp.comp!.map(capitalise).join(', ')}.
        </>
      ),
      rate: comp.rate,
      margin: evalRow(r?.evaluation, 'comp')?.gain ?? 0,
      held: heldLine(
        compNote,
        "A team's favourite comp came back in later maps more often than chance.",
      ),
      to: '/teams/$team/habits',
      map,
      more: 'Open Habits',
    })
  const operatorCard = useOperatorCard(team, window, o, tested(r?.habit_notes, 'operator'))
  if (operatorCard.card) cards.push(operatorCard.card)
  const vq = useVeto(team, { window })
  const ban = pickBan(ok(vq.data))
  const banTest = evalRow(r?.evaluation, 'veto_first_ban')
  if (ban && banTest)
    cards.push({
      key: 'first-ban',
      visual: <MapImage map={ban.map} width={44} height={20} />,
      sentence: <>{mapTitle(ban.map)} is their usual first ban.</>,
      rate: ban.rate,
      margin: banTest.gain ?? 0,
      held: (
        <>
          Checked on later series: their earlier first ban named the next one in {xn(banTest.hit)},
          the league's most common first ban in {xn(banTest.league)}.
        </>
      ),
      to: '/teams/$team/veto',
      more: 'Open Map veto',
    })
  const sq = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!team && !!map } })
  const spot = pickSpot(ok(sq.data))
  const spotTest = evalRow(r?.evaluation, 'spots_own')
  if (spot && spotTest && map)
    cards.push({
      key: 'spot',
      visual: <AbilityIcon ability={spot.ability} size={34} />,
      sentence: (
        <>
          On {mapTitle(map)} they put {capitalise(spot.agent)}'s{' '}
          {abilityTitle(spot.ability).toLowerCase()} on the same spot, on {sideWord(spot.side)}.
        </>
      ),
      rate: spot.rounds,
      margin: spotTest.gain ?? 0,
      held: (
        <>
          <span className="block">
            Other teams on this map and side: <RateText rate={spot.league} />.
          </span>
          <span className="block">
            Checked on later maps: habit spots found in earlier maps came back in {xn(spotTest.hit)}
            , other teams' spots in {xn(spotTest.league)}.
          </span>
        </>
      ),
      to: '/teams/$team/spots',
      map,
      more: 'Open Spots',
    })
  const held = heldNotes(r?.habit_notes)
  const choose = useChooseTeam()
  const name = useTeamList().name(team)
  const pending =
    ovq.isPending ||
    op.isPending ||
    ref.isPending ||
    (!!map && (hq.isPending || sq.isPending)) ||
    vq.isPending ||
    operatorCard.pending
  return (
    <>
      <PageHead title={`Scouting ${name}`} scope={scopeOf(ovq.data)}>
        {ov?.record && (
          <span className="text-label text-muted-foreground">
            Series won <RateText rate={ov.record} />
          </span>
        )}
        <button
          type="button"
          onClick={choose}
          className="rounded-md border border-border px-3 py-1.5 text-label font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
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
              {
                key: 'habits',
                label: 'Habits that held up in later maps',
                ours: (
                  <span className="xn">
                    {held.length}/{r.habit_notes.length} habits
                  </span>
                ),
              },
              ...heldRows(r.evaluation).map((e) => ({
                key: e.kind,
                label: HELD_LABEL[e.kind]!,
                ours: <RateText rate={heldRate(e, e.hit)} />,
                league: <RateText rate={heldRate(e, e.league)} />,
              })),
            ]}
            note={heldNote(held)}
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
          fix:
            window && window !== 'all'
              ? {
                  label: 'Try all maps',
                  run: () => navigate({ search: (s) => ({ ...s, window: undefined }) }),
                }
              : undefined,
        }
      : undefined,
  )
  return null
}
