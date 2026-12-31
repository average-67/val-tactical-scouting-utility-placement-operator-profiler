import type { ReactNode } from 'react'

export type Place = { t: number; u: number; v: number }

export type Track = {
  key: string
  name: string
  picture: ReactNode
  look: string
  steps: Place[]
  out: readonly (readonly [from: number, to: number])[]
}

export type MapMark = Place & { key: string; name: string; look: string }

export function placeAt({ steps, out }: Pick<Track, 'steps' | 'out'>, t: number) {
  if (out.some(([from, to]) => t >= from && t < to)) return undefined
  const next = steps.findIndex((s) => s.t > t)
  const b = steps.at(next)
  const a = next === 0 ? b : next < 0 ? b : steps[next - 1]
  if (!a || !b) return undefined
  const part = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0
  return { u: a.u + (b.u - a.u) * part, v: a.v + (b.v - a.v) * part }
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
