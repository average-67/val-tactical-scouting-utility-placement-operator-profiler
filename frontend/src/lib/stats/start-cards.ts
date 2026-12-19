import type {
  EvalKind,
  EvalRow,
  Habit,
  OperatorOut,
  Rate,
  SpotsOut,
  TestNote,
  VetoOut,
} from '@/api/generated'
import { Evidence, HabitKey, Side, VetoAction } from '@/api/generated'
import { LABEL, type HabitNote, habitNotes } from '@/lib/stats/habits'
import { sideWord } from '@/lib/text/format'
import { live, percent, solid } from '@/lib/stats/rate'
import { Unit } from '@/api/generated'

export const HELD_LABEL: Partial<Record<EvalKind, string>> = {
  veto_first_ban: 'First ban repeats in later series',
  comp: 'Top comp repeats on the same map',
  spots_own: 'Habit spots repeat in later maps',
}

export const tested = (tests: TestNote[] | undefined, key: HabitKey) =>
  habitNotes(tests).find((n) => n.habit === key && n.evidence === Evidence.repeats)

export const heldLine = (n: TestNote, what: string) =>
  `${what} Tested on ${n.maps.toLocaleString('en')} maps of ${n.teams} teams.`

export const strongestSide = (o: OperatorOut | undefined) =>
  o &&
  ([Side.defender, Side.attacker] as const)
    .filter((s) => solid(o.hold[s]))
    .sort((a, b) => percent(o.hold[b]) - percent(o.hold[a]))[0]

export const evalRow = (rows: EvalRow[] | undefined, kind: EvalKind) =>
  rows?.find((e) => e.kind === kind && e.evidence === Evidence.repeats && solid(e.hit))

export const heldRate = (e: EvalRow, r: Rate): Rate =>
  e.kind === 'veto_first_ban' ? { ...r, unit: Unit.series } : r

export const pickComp = (habits: Habit[] | undefined) =>
  habits?.find(
    (h) =>
      h.key === HabitKey.comp &&
      h.evidence === Evidence.repeats &&
      h.comp &&
      solid(h.rate) &&
      percent(h.rate) >= 25,
  )

export const pickBan = (veto: VetoOut | undefined) =>
  veto?.usual.find((u) => u.action === VetoAction.ban && solid(u.rate))

export const pickSpot = (spots: SpotsOut | undefined) =>
  spots?.spots
    .filter((x) => x.evidence === Evidence.repeats && solid(x.rounds) && solid(x.league))
    .sort((a, b) => (b.rounds.low ?? 0) - (a.rounds.low ?? 0))[0]

export const pickOperatorMap = (o: OperatorOut | undefined) =>
  [...(o?.by_map ?? [])].filter((m) => solid(m.hold)).sort((a, b) => b.hold.x - a.hold.x)[0]?.map

export const heldNotes = (tests: TestNote[] | undefined) =>
  habitNotes(tests).filter((n) => n.evidence === Evidence.repeats)

type HeldRow = EvalRow & { league: Rate }

export const heldRows = (evaluation: EvalRow[] | undefined) =>
  (evaluation ?? []).filter(
    (e): e is HeldRow => e.kind in HELD_LABEL && live(e.hit) && !!e.league && !e.league.hidden,
  )

export const heldNote = (held: HabitNote[]) =>
  `Each habit was read on every team's earlier maps, then checked on its later ones. ${held.length ? `Held: ${held.map((n) => `${LABEL[n.habit].toLowerCase()}${n.side ? ` on ${sideWord(n.side)}` : ''}`).join(', ')}.` : 'None held.'}`
