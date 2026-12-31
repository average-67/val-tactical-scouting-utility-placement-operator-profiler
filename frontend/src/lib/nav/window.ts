import type { Window } from '@/api/generated'
import { APP } from '@/lib/game/app'

export const WindowKind = {
  all: 'all',
  season: 'season',
  event: 'event',
} as const
export type WindowKind = (typeof WindowKind)[keyof typeof WindowKind]

const eventLabel = (slug: string) =>
  slug
    .split('-')
    .map((w) => (APP.capitals.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')

export const windowKey = (w: string | Window) => (typeof w === 'string' ? w : w.key)

const patchText = ([a, b]: string[]) => (a === b ? `Patch ${a}` : `Patches ${a}–${b}`)

export function windowLabel(value: string | Window): string {
  if (typeof value !== 'string') {
    const head = value.season ? `Season ${value.season}` : value.event && eventLabel(value.event)
    const patches = value.patches?.length === 2 ? patchText(value.patches) : undefined
    return [head, patches].filter(Boolean).join(', ') || windowLabel(value.key)
  }
  if (value === 'all') return 'All games'
  if (/^\d{4}$/.test(value)) return `Season ${value}`
  const combined = value.match(/^(?:(\d{4})|(.+))~patches-(.+)-(.+)$/)
  if (combined) {
    const [, season, event, start, end] = combined
    const prefix = season ? `Season ${season}` : eventLabel(event)
    const label = start === end ? `Patch ${start}` : `Patches ${start}–${end}`
    return `${prefix}, ${label}`
  }
  const patches = value.match(/^patches-(.+)-(.+)$/)
  if (patches)
    return patches[1] === patches[2] ? `Patch ${patches[1]}` : `Patches ${patches[1]}–${patches[2]}`
  return value && eventLabel(value)
}

export function splitWindow(value: string): { scope: string; from?: string; to?: string } {
  const [head, tail] = value.includes('~')
    ? value.split('~')
    : value.startsWith('patches-')
      ? ['all', value]
      : [value, undefined]
  const m = tail?.match(/^patches-(.+)-(.+)$/)
  return { scope: head, from: m?.[1], to: m?.[2] }
}
export const rangeKey = (scope: string, from: string, to: string) =>
  `${scope === 'all' ? '' : `${scope}~`}patches-${from}-${to}`
