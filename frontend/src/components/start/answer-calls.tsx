import { Side } from '@/api/generated'
import type { OperatorOut, OperatorTimingOut, Share, SpotsOut } from '@/api/generated'
import { numbers } from '@/components/habits/call-art'
import type { Call, CallPage } from '@/components/shared/cards/call-cards'
import { HoldsUp, type TestedCall } from '@/components/shared/cards/holds-up'
import { sideArt, spotArt, windowArt } from '@/components/start/answer-art'
import { SPAWN } from '@/lib/forecast/hunts'
import { MIN_HELD } from '@/lib/game/weapons/weapons'
import { abilityTitle } from '@/lib/map/layer'
import { live, rankOf, solid } from '@/lib/stats/shapes'
import { capitalise, sideWord } from '@/lib/text/format'

const TOP = 4

type Ranked = { share: Share }

const mostUsed = <T extends Ranked>(calls: T[]) =>
  calls
    .filter((c) => solid(c.share) && c.share.count > 0)
    .toSorted((a, b) => rankOf(b.share) - rankOf(a.share) || b.share.count - a.share.count)

const onSide = (side?: Side) => (side ? [side] : [Side.attacker, Side.defender])

export function utilityCalls(
  found: SpotsOut,
  map: string,
  side: Side | undefined,
  page: (ability: string) => CallPage,
): Call[] {
  const calls = found.spots
    .filter((s) => s.callout !== SPAWN && (!side || s.side === side))
    .map((s) => ({
      id: s.ability,
      page: page(s.ability),
      ...spotArt(map, s, found),
      title: `${capitalise(s.agent)}'s ${abilityTitle(s.ability).toLowerCase()}${s.callout ? ` at ${s.callout}` : ''}`,
      note: `On ${sideWord(s.side)}`,
      ...numbers(s.rounds, `rounds with ${capitalise(s.agent)}`, s.league),
    }))
  return mostUsed(calls)
    .filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i)
    .slice(0, TOP)
}

function sideCalls({ map, held: o, timing }: OperatorData, side: Side | undefined, page: CallPage) {
  if (!o) return []
  if (o.hold.attacker.count + o.hold.defender.count < MIN_HELD) return []
  return onSide(side).map((s) => ({
    id: `side ${s}`,
    page,
    ...sideArt(map, s, timing, o.by_agent?.[0]?.agent),
    title: `They have an Operator on ${sideWord(s)}`,
    ...numbers(o.hold[s], 'rounds', o.league_hold[s]),
  }))
}

function timingCalls({ map, held, timing: t, test }: OperatorData, page: CallPage) {
  if (!t) return []
  const early = t.windows.filter((w) => w.start_s < 40)
  return early.map((w) => {
    const forward = 2 * w.rate.count > w.rate.total
    const part = (r: Share) => (forward ? r : { count: r.total - r.count, total: r.total })
    const league = t.league.find((l) => l.start_s === w.start_s)?.rate
    return {
      id: `time ${w.start_s}`,
      page,
      ...windowArt(map, w, t, held?.by_agent?.[0]?.agent),
      title: `Operator ${forward ? 'stands forward' : 'stays back'}`,
      note: `${w.start_s} → ${w.end_s} s, on defence${w.cells[0] ? `, most often at ${w.cells[0].callout}` : ''}`,
      ...numbers(part(w.rate), 'defence rounds', live(league) ? part(league) : undefined),
      test: <HoldsUp row={test} unit="rounds" />,
    }
  })
}

type OperatorData = {
  map: string
  held?: OperatorOut
  timing?: OperatorTimingOut
  test?: TestedCall
}

export const operatorCalls = (data: OperatorData, side: Side | undefined, page: CallPage): Call[] =>
  mostUsed([
    ...sideCalls(data, side, page),
    ...(side === Side.attacker ? [] : timingCalls(data, page)),
  ]).slice(0, TOP)
