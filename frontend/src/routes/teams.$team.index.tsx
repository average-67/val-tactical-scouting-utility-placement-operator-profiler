import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import type { OperatorOut, Rate } from '@/api/generated'
import { HabitKey } from '@/api/generated'
import { type HabitNote, habitNotes } from '@/lib/stats/habits'
import {
  useHabits,
  useOperator,
  useMapsOperator,
  useOverview,
  useReference,
  useSpots,
  useVeto,
} from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { Answers } from '@/components/start/answers'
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
import { useTeamList } from '@/hooks/use-teams'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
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
import { WindowKind } from '@/api/generated'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch('window', 'map', 'side', 'vs'),
  component: Start,
})

type CropProps = {
  map: string
  u: number
  v: number
  size?: number
  zoom?: number
}

function Crop({ map, u, v, size = 72, zoom = 3 }: CropProps) {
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
  const timing = useMapsOperator(
    team,
    { map: map ?? '', window },
    { query: { enabled: !!team && !!map } },
  )
  const t = ok(timing.data)
  const pending = !!map && timing.isPending
  const side = strongestSide(o)
  if (!o || !note || !map || !t || !side || percent(o.hold[side]) < 10) return { pending }
  const top = cells(t.layer)
    .filter((c) => c.side === side)
    .sort((a, b) => b.count - a.count)[0]
  if (!top) return { pending }
  const card: Sure = {
    key: 'operator',
    visual: <Crop map={map} u={top.u} v={top.v} />,
    sentence: (
      <>
        {o.main_holder ?? 'Their Operator player'} holds the Operator on {sideWord(side)}. On{' '}
        {mapTitle(map)} the spot they use most is the one marked.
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
  const compNote = tested(r?.tests, HabitKey.comp)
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
      margin: evalRow(r?.evaluation, HabitKey.comp)?.gain ?? 0,
      held: heldLine(
        compNote,
        "A team's favourite comp came back in later maps more often than chance.",
      ),
      to: '/teams/$team/habits',
      map,
      more: 'Open Habits',
    })
  const operatorCard = useOperatorCard(
    team,
    window,
    o,
    tested(r?.tests, HabitKey.operator_gun_buys),
  )
  if (operatorCard.card) cards.push(operatorCard.card)
  const vq = useVeto(team, { window })
  const ban = pickBan(ok(vq.data))
  const banTest = evalRow(r?.evaluation, 'veto_first_ban')
  if (ban?.subject && banTest?.league)
    cards.push({
      key: 'first-ban',
      visual: <MapImage map={ban.subject} width={44} height={20} />,
      sentence: <>{mapTitle(ban.subject)} is their usual first ban.</>,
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
  if (spot && spotTest?.league && map)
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
  const held = heldNotes(r?.tests)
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
      <PageHead title={`Scouting ${name}`} scope={scopeOf(ovq.data)} />
      <PageFilters keys={['map', 'side']} scope={scopeOf(ovq.data)} defaultWindow="all" />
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
        {r && habitNotes(r.tests).length > 0 && (
          <HeldStrip
            items={[
              {
                key: 'habits',
                label: 'Habits that held up in later maps',
                ours: (
                  <span className="xn">
                    {held.length}/{habitNotes(r.tests).length} habits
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

type NoCardsProps = { empty: boolean }

function NoCards({ empty }: NoCardsProps) {
  const { window } = Route.useSearch()
  const navigate = Route.useNavigate()
  useGap(
    'sure',
    empty
      ? {
          title: "What we're sure of",
          reason: 'None of their habits repeat often enough in this window to show.',
          fix:
            window && window !== WindowKind.all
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
