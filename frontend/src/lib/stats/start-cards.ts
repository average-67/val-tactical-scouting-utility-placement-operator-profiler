import { useParams, useSearch } from '@tanstack/react-router'
import type {
  EvalKind,
  EvalRow,
  Habit,
  HabitNote,
  OperatorOut,
  Rate,
  SpotsOut,
  VetoOut,
} from '@/api/generated'
import { LABEL } from '@/lib/stats/habits'
import { sideWord } from '@/lib/text/format'
import { live, percent, solid } from '@/lib/stats/rate'

export const HELD_LABEL: Partial<Record<EvalKind, string>> = {
  veto_first_ban: 'First ban repeats in later series',
  comp: 'Top comp repeats on the same map',
  spots_own: 'Habit spots repeat in later maps',
}

export const tested = (notes: HabitNote[] | undefined, key: HabitNote['key']) =>
  notes?.find((n) => n.key === key && n.repeats)

export const heldLine = (n: HabitNote, what: string) =>
  `${what} Tested on ${n.maps.toLocaleString('en')} maps of ${n.teams} teams.`

export const strongestSide = (o: OperatorOut | undefined) =>
  o &&
  (['defender', 'attacker'] as const)
    .filter((s) => solid(o.hold[s]))
    .sort((a, b) => percent(o.hold[b]) - percent(o.hold[a]))[0]

export const evalRow = (rows: EvalRow[] | undefined, kind: EvalKind) =>
  rows?.find((e) => e.kind === kind && e.beats_league && solid(e.hit))

export const heldRate = (e: EvalRow, r: Rate): Rate =>
  e.kind === 'veto_first_ban' ? { ...r, unit: 'series' } : r

export const pickComp = (habits: Habit[] | undefined) =>
  habits?.find(
    (h) => h.key === 'comp' && h.repeats && h.comp && solid(h.rate) && percent(h.rate) >= 25,
  )

export const pickBan = (veto: VetoOut | undefined) =>
  veto?.usual.find((u) => u.action === 'ban' && solid(u.rate))

export const pickSpot = (spots: SpotsOut | undefined) =>
  spots?.spots
    .filter((x) => x.habit === 'theirs' && solid(x.rounds) && solid(x.league))
    .sort((a, b) => (b.rounds.low ?? 0) - (a.rounds.low ?? 0))[0]

export const pickOperatorMap = (o: OperatorOut | undefined) =>
  [...(o?.by_map ?? [])].filter((m) => solid(m.hold)).sort((a, b) => b.hold.x - a.hold.x)[0]?.map

export const heldNotes = (notes: HabitNote[] | undefined) => notes?.filter((n) => n.repeats) ?? []

export const heldRows = (evaluation: EvalRow[] | undefined) =>
  (evaluation ?? []).filter((e) => e.kind in HELD_LABEL && live(e.hit) && !e.league.hidden)

export const heldNote = (held: HabitNote[]) =>
  `Each habit was read on every team's earlier maps, then checked on its later ones. ${held.length ? `Held: ${held.map((n) => `${LABEL[n.key].toLowerCase()}${n.side ? ` on ${sideWord(n.side)}` : ''}`).join(', ')}.` : 'None held.'}`

export const useStart = () => {
  const { team } = useParams({ from: '/teams/$team/' })
  const s = useSearch({ from: '/teams/$team/' })
  return { ...s, team, window: s.window ?? 'all' }
}
