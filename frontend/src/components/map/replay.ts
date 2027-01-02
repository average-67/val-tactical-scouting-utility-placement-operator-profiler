import type { ReactNode } from 'react'

export type Place = { t: number; u: number; v: number }

export type Track = {
  key: string
  name: string
  picture: ReactNode
  look: string
  ink: string
  steps: Place[]
  out: readonly (readonly [from: number, to: number])[]
  rings?: readonly number[]
}

export type ReplayEvent = {
  key: string
  t: number
  row: 0 | 1
  layer: string
  name: string
  look: string
  mark: ReactNode
  feed?: ReactNode
}

export function groupsOf(events: ReplayEvent[], gap: number) {
  const groups: ReplayEvent[][] = []
  for (const e of events) {
    const last = groups.at(-1)
    if (last && e.t - last[0]!.t < gap) last.push(e)
    else groups.push([e])
  }
  return groups
}

export type ReplayLayer = { key: string; label: string; icon: ReactNode }

export type TeamRow = {
  key: string
  picture: ReactNode
  name: string
  score?: ReactNode
  extra?: ReactNode
  dead?: boolean
  back?: number
  flag?: ReactNode
}

export type TeamSide = { title: ReactNode; rows: TeamRow[] }

export const PATHS = 'paths'

export function placeAt({ steps, out }: Pick<Track, 'steps' | 'out'>, t: number) {
  if (out.some(([from, to]) => t >= from && t < to)) return undefined
  const next = steps.findIndex((s) => s.t > t)
  const b = steps.at(next)
  const a = next === 0 ? b : next < 0 ? b : steps[next - 1]
  if (!a || !b) return undefined
  const part = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0
  return { u: a.u + (b.u - a.u) * part, v: a.v + (b.v - a.v) * part }
}

export function trailsOf({ steps, out }: Pick<Track, 'steps' | 'out'>, from: number, t: number) {
  const walked = steps.filter((s) => s.t >= from && s.t <= t)
  const now = placeAt({ steps, out }, t)
  const trails: Place[][] = [[]]
  for (const place of now ? [...walked, { ...now, t }] : walked) {
    const last = trails.at(-1)!.at(-1)
    if (last && out.some(([gone]) => gone >= last.t && gone < place.t)) trails.push([])
    trails.at(-1)!.push(place)
  }
  return trails.filter((trail) => trail.length > 1)
}

export const at = ({ u, v }: { u: number; v: number }) => ({
  left: `${u * 100}%`,
  top: `${v * 100}%`,
})

const RING = 0.02

export function apart(i: number, all: number) {
  const angle = (2 * Math.PI * i) / all
  return { u: RING * Math.cos(angle), v: RING * Math.sin(angle) }
}

export const jumpTo = (t: number, lead: number) => Math.max(0, t - lead)

export const nextEvent = <E extends { t: number }>(events: E[], now: number, lead: number) =>
  events.find((e) => jumpTo(e.t, lead) > now)

export function previousEvent<E extends { t: number }>(
  events: E[],
  now: number,
  lead: number,
  slack = 0,
) {
  const current = events.findLast((e) => jumpTo(e.t, lead) <= now)
  if (!current) return undefined
  const from = jumpTo(current.t, lead)
  return now - from > slack ? current : events.findLast((e) => jumpTo(e.t, lead) < from)
}
