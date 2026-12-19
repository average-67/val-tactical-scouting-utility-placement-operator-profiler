import type { EvalRow, OperatorOut, Rate, TestNote } from '@/api/generated'
import { HabitKey, useHabits, useMapsOperator, useSpots, useVeto } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { AbilityIcon } from '@/components/shared/icons'
import { MapImage } from '@/components/shared/map-image'
import { RateText } from '@/components/shared/rate'
import type { Sure } from '@/components/start/start-blocks'
import { type HabitNote } from '@/lib/stats/habits'
import { mapTitle, sideWord, capitalise } from '@/lib/text/format'
import { abilityTitle, cells } from '@/lib/map/layer'
import { percent } from '@/lib/stats/rate'
import { ok } from '@/lib/query/api'
import {
  evalRow,
  heldLine,
  pickBan,
  pickComp,
  pickOperatorMap,
  pickSpot,
  strongestSide,
  tested,
} from '@/lib/stats/start-cards'
import { mapImage, MAPS } from '@/lib/game/val-assets'

export type CardResult = { card?: Sure; pending: boolean }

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

type StartRef = { tests?: TestNote[]; evaluation?: EvalRow[] }

export function useCompCard(
  team: string,
  window: string,
  map: string | undefined,
  ref: StartRef | undefined,
): CardResult {
  const hq = useHabits(
    team,
    { window, map: map ?? undefined },
    { query: { enabled: !!team && !!map } },
  )
  const comp = pickComp(ok(hq.data)?.habits)
  const agents = comp?.comp
  const note = tested(ref?.tests, HabitKey.comp)
  const pending = !!map && hq.isPending
  if (!comp || !agents || !note || !map) return { pending }
  const card: Sure = {
    key: 'comp',
    visual: (
      <span className="flex -space-x-1.5">
        {agents.slice(0, 3).map((a) => (
          <AgentIcon key={a} name={capitalise(a)} size={34} />
        ))}
      </span>
    ),
    sentence: (
      <>
        On {mapTitle(map)} they play {agents.map(capitalise).join(', ')}.
      </>
    ),
    rate: comp.rate,
    margin: evalRow(ref?.evaluation, HabitKey.comp)?.gain ?? 0,
    held: heldLine(note, "A team's favourite comp came back in later maps more often than chance."),
    to: '/teams/$team/habits',
    map,
    more: 'Open Habits',
  }
  return { card, pending }
}

export function useOperatorCard(
  team: string,
  window: string,
  o: OperatorOut | undefined,
  note: HabitNote | undefined,
): CardResult {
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

export function useBanCard(team: string, window: string, ref: StartRef | undefined): CardResult {
  const vq = useVeto(team, { window })
  const ban = pickBan(ok(vq.data))
  const test = evalRow(ref?.evaluation, 'veto_first_ban')
  const pending = vq.isPending
  if (!ban?.subject || !test?.league) return { pending }
  const card: Sure = {
    key: 'first-ban',
    visual: <MapImage map={ban.subject} width={44} height={20} />,
    sentence: <>{mapTitle(ban.subject)} is their usual first ban.</>,
    rate: ban.rate,
    margin: test.gain ?? 0,
    held: (
      <>
        Checked on later series: their earlier first ban named the next one in {xn(test.hit)}, the
        league's most common first ban in {xn(test.league)}.
      </>
    ),
    to: '/teams/$team/veto',
    more: 'Open Map veto',
  }
  return { card, pending }
}

export function useSpotCard(
  team: string,
  window: string,
  map: string | undefined,
  ref: StartRef | undefined,
): CardResult {
  const sq = useSpots(team, { map: map ?? '', window }, { query: { enabled: !!team && !!map } })
  const spot = pickSpot(ok(sq.data))
  const test = evalRow(ref?.evaluation, 'spots_own')
  const pending = !!map && sq.isPending
  if (!spot || !test?.league || !map) return { pending }
  const card: Sure = {
    key: 'spot',
    visual: <AbilityIcon ability={spot.ability} size={34} />,
    sentence: (
      <>
        On {mapTitle(map)} they put {capitalise(spot.agent)}'s{' '}
        {abilityTitle(spot.ability).toLowerCase()} on the same spot, on {sideWord(spot.side)}.
      </>
    ),
    rate: spot.rounds,
    margin: test.gain ?? 0,
    held: (
      <>
        <span className="block">
          Other teams on this map and side: <RateText rate={spot.league} />.
        </span>
        <span className="block">
          Checked on later maps: habit spots found in earlier maps came back in {xn(test.hit)},
          other teams' spots in {xn(test.league)}.
        </span>
      </>
    ),
    to: '/teams/$team/spots',
    map,
    more: 'Open Spots',
  }
  return { card, pending }
}

export const withCard = (results: CardResult[]) => results.flatMap((r) => (r.card ? [r.card] : []))
