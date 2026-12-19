import type { EvalKind, HabitTest } from '@/api/generated'
import { sideWord } from '@/lib/text/format'
import { LABEL, type HabitNote } from '@/lib/stats/habits'

export const TEST: Record<HabitTest, string> = {
  correlation: 'Teams that did it more early on kept doing it more later',
  brier_skill: "A team's early rate forecast its later games better than the league rate",
  share_gain: "A team's early favourites came back more often than chance",
}
export const EVAL: Record<EvalKind, string> = {
  veto_first_ban: 'Veto order: first ban',
  veto_pick: 'Veto order: pick',
  veto_decider: 'Veto order: decider',
  first_ban_in_event: 'First ban, later in the same event',
  comp: 'Top comp on a map',
  spots_own: 'Their habit spots',
  spots_standard: 'League-standard spots',
}
export const noteName = (n: HabitNote) =>
  [LABEL[n.habit], sideWord(n.side ?? undefined)].filter(Boolean).join(', ')
export const num = (v: number | null) =>
  v === null ? '—' : (Math.round(v * 100) / 100 || 0).toFixed(2)
export const sample = (n: HabitNote) => `${n.maps.toLocaleString('en')} maps, ${n.teams} teams`
