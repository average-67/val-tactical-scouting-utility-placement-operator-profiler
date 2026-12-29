import type { HistorySeries, ReplayStep } from '@/api/generated'
import { timesBefore } from './earlier'

/** How a call that was not our first name went. */
export const MISS = {
  named: 'Our 2nd or 3rd name',
  new: 'First time they did this',
  other: 'None of our three names',
} as const

export type Miss = keyof typeof MISS
export const missReasons = Object.keys(MISS) as Miss[]

/** `matches` is the /history of the team that took the step, newest first. */
export function missOf(
  step: Pick<ReplayStep, 'hit' | 'kind' | 'played' | 'shown'>,
  matches: HistorySeries[],
  key: string,
): Miss | undefined {
  if (step.hit !== false) return undefined
  if (step.shown.some((m) => step.played.includes(m))) return 'named'
  return timesBefore(matches, key, step)?.count === 0 ? 'new' : 'other'
}
