import type { MapArea } from '@/lib/map/zoom'
import raw from './callouts.json'

type Callout = [string, string, number, number]

const callouts = (map: string) => (raw as unknown as Record<string, Callout[]>)[map] ?? []

export const calloutUv = (map: string, name: string) => {
  const found = callouts(map).find(([n]) => n === name)
  return found && { u: found[2], v: found[3] }
}

const AREAS = ['A Site', 'B Site', 'C Site', 'Attacker spawn', 'Defender spawn']

export const mapAreas = (map: string): MapArea[] =>
  AREAS.flatMap((name) => {
    const at = calloutUv(map, name)
    return at ? [{ name: name.replace(' spawn', 's'), ...at }] : []
  })

export const placeAt = (map: string, u: number, v: number) =>
  callouts(map)
    .map(([name, , x, y]) => ({ name, d: (x - u) ** 2 + (y - v) ** 2 }))
    .sort((a, b) => a.d - b.d)[0]?.name ?? 'Open ground'

export type MapLabel = {
  text: string
  u: number
  v: number
  at: { u: number; v: number }
  site: boolean
  count?: string
  countOver?: boolean
  box: Taken
}

export type Taken = { u: number; v: number; w: number; h: number }

type Point = { u: number; v: number }
type Placing = Omit<MapLabel, 'box'>

const USUAL_WIDTH = 430
const SITE = { w: 0.03, h: 0.032 }
const PX = {
  letter: 7.3,
  narrowerBy: 3.2,
  widerBy: 3.3,
  spawnSign: 12,
  plate: 8,
  halfLine: 8,
  near: 11.5,
  far: 23,
  beside: 5,
  ownDotCloserBy: 3,
  halfPercentWidth: 20,
  halfPercentLine: 9,
}
const CORNER = 0.9
const NARROW = /[ iljIrtf]/g
const WIDE = /[mwMW%]/g

const touch = (a: Taken, b: Taken) =>
  Math.abs(a.u - b.u) < a.w + b.w && Math.abs(a.v - b.v) < a.h + b.h

const covered = (a: Taken, b: Taken) =>
  Math.max(0, a.w + b.w - Math.abs(a.u - b.u)) * Math.max(0, a.h + b.h - Math.abs(a.v - b.v))

const inside = ({ u, v, w, h }: Taken) => u >= w && u <= 1 - w && v >= h && v <= 1 - h

const distance = (box: Taken, { u, v }: Point) =>
  Math.hypot(Math.max(0, Math.abs(box.u - u) - box.w), Math.max(0, Math.abs(box.v - v) - box.h))

const widthOf = ({ text, count }: Placing) => {
  const said = count ? `${text} ${count}` : text
  const letters = (kind: RegExp) => said.match(kind)?.length ?? 0
  return (
    said.length * PX.letter -
    letters(NARROW) * PX.narrowerBy +
    letters(WIDE) * PX.widerBy +
    (text.endsWith(' spawn') ? PX.spawnSign : 0) +
    PX.plate
  )
}

function siteLabel(l: Placing, width: number): MapLabel {
  if (!l.count) return { ...l, box: { ...SITE, u: l.u, v: l.v } }
  const line = PX.halfPercentLine / width
  const countOver = l.v + SITE.h + 2 * line > 1
  const box = {
    u: l.u,
    v: l.v + (countOver ? -line : line),
    w: Math.max(SITE.w, PX.halfPercentWidth / width),
    h: SITE.h + line,
  }
  return { ...l, countOver, box }
}

const AROUND = [
  [0, -1],
  [0, 1],
  [1, 0],
  [-1, 0],
  [1, -1],
  [-1, -1],
  [1, 1],
  [-1, 1],
]
const SHIFTS = [
  { u: 0, v: 0 },
  ...[0.05, 0.08, 0.11].flatMap((d) => AROUND.map(([u, v]) => ({ u: u * d, v: v * d }))),
]

function clearestSite(l: Placing, width: number, taken: Taken[]) {
  const hidden = ({ box }: MapLabel) =>
    inside(box) ? taken.reduce((sum, o) => sum + covered(box, o), 0) : Infinity
  return SHIFTS.map((by) => siteLabel({ ...l, u: l.u + by.u, v: l.v + by.v }, width)).reduce(
    (best, next) => (hidden(next) < hidden(best) ? next : best),
  )
}

function spots(l: Placing, width: number): Taken[] {
  const size = {
    w: widthOf(l) / 2 / width,
    h: PX.halfLine / width,
  }
  const near = [PX.near / width, -PX.near / width]
  const u = Math.min(Math.max(l.u, size.w), 1 - size.w)
  const over = (d: number) => ({ ...size, u, v: l.v + d })
  const sides = (shift: number, rows: number[]) =>
    rows.flatMap((d) => [shift, -shift].map((x) => ({ ...size, u: l.u + x, v: l.v + d })))
  const beside = size.w + PX.beside / width
  return [
    ...near.map(over),
    ...sides(beside, [0]),
    ...sides(size.w * CORNER, near),
    ...sides(beside, [size.h, -size.h]),
    ...[PX.far / width, -PX.far / width].map(over),
  ].filter(inside)
}

export function mapLabels(
  map: string,
  taken: Taken[] = [],
  counts?: Map<string, string>,
  width = USUAL_WIDTH,
): MapLabel[] {
  const all = callouts(map)
  const once = all.filter(([name], i) => all.findIndex(([n]) => n === name) === i)
  const labels: Placing[] = once.map(([name, , u, v]) => {
    const site = name.endsWith(' Site')
    return { text: site ? name[0] : name, u, v, at: { u, v }, site, count: counts?.get(name) }
  })
  const placed = labels.filter((l) => l.site).map((l) => clearestSite(l, width, taken))
  const order = [...(counts?.keys() ?? [])]
  const rank = (l: Placing) => (l.count ? order.indexOf(l.text) : order.length)
  const names = labels.filter((l) => !l.site).sort((a, b) => rank(a) - rank(b) || a.u - b.u)
  const dots = new Set(names)
  for (const l of names) {
    const busy = [...taken, ...placed.map((p) => p.box)]
    const isOwn = (box: Taken) =>
      [...dots].every(
        (o) => o === l || distance(box, o.at) >= distance(box, l.at) + PX.ownDotCloserBy / width,
      )
    const box = spots(l, width).find((b) => busy.every((o) => !touch(b, o)) && isOwn(b))
    if (box) placed.push({ ...l, u: box.u, v: box.v, box })
    else dots.delete(l)
  }
  return placed
}
