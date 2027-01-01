import { VetoAction, VetoWho } from '@/api/generated'
import type { Share, VetoMap, VetoStep } from '@/api/generated'

const { ban, pick, decider } = VetoAction
const ORDER = [ban, ban, pick, pick, ban, ban, decider]
export const POOL = ORDER.length

export type First = typeof VetoWho.team | typeof VetoWho.opponent
export type Turn = { step: number; who: VetoWho; action: VetoAction; map?: string }

export function turnsOf(pool: string[], gone: string[], first: First): Turn[] {
  const taken = gone.filter((m) => pool.includes(m)).slice(0, ORDER.length - 1)
  const left = pool.filter((m) => !taken.includes(m))
  const second = first === VetoWho.team ? VetoWho.opponent : VetoWho.team
  return ORDER.map((action, i) => ({
    step: i + 1,
    action,
    who: action === decider ? VetoWho.both : i % 2 ? second : first,
    map: taken[i] ?? (action === decider && left.length === 1 ? left[0] : undefined),
  }))
}

export const habitAt = ({ action, step }: Turn, map?: VetoMap): Share | undefined =>
  action === decider
    ? map?.decider
    : action === pick
      ? map?.picks
      : step < 3
        ? map?.first_bans
        : map?.bans

export const namedAt = ({ action, step, who }: Turn, plan: VetoStep[] = []) =>
  action === ban && step > 2
    ? []
    : (plan.find((s) => s.action === action && s.who === who)?.shown ?? [])

export function mapsAt(turns: Turn[], plan?: VetoStep[]): (string | undefined)[] {
  const used = new Set(turns.map((t) => t.map))
  return turns.map((t) => {
    const map = t.map ?? namedAt(t, plan).find((m) => !used.has(m))
    used.add(map)
    return map
  })
}

export type SeriesMap = { map: string; who: VetoWho; place: number }

export function seriesOf(turns: Turn[], plan?: VetoStep[]): SeriesMap[] {
  const maps = mapsAt(turns, plan)
  return turns.flatMap(({ action, who, step }, i) => {
    const map = maps[i]
    return map && action !== ban ? [{ map, who, place: action === decider ? 3 : step - 2 }] : []
  })
}

export const inOurWords = (plan: VetoStep[] | undefined, first: First): VetoStep[] =>
  (plan ?? []).map((s) =>
    s.who === VetoWho.both || first === VetoWho.team
      ? s
      : { ...s, who: s.who === VetoWho.team ? VetoWho.opponent : VetoWho.team },
  )
