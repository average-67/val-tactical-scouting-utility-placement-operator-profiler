import raw from './callouts.json'

// u, v: 0..1 on the minimap from the top left. A copy of the backend's data/callouts.json.
type Callout = [string, string, number, number]

export const callouts = (map: string) => (raw as unknown as Record<string, Callout[]>)[map] ?? []

export const calloutUv = (map: string, name: string) => {
  const found = callouts(map).find(([n]) => n === name)
  return found && { u: found[2], v: found[3] }
}

export const placeAt = (map: string, u: number, v: number) =>
  callouts(map)
    .map(([name, , x, y]) => ({ name, d: (x - u) ** 2 + (y - v) ** 2 }))
    .sort((a, b) => a.d - b.d)[0]?.name ?? 'Open ground'

export type MapLabel = {
  text: string
  u: number
  v: number
  /** The place itself: the name stands just under or over it. */
  at: { u: number; v: number }
  site: boolean
  count?: number
  box: Taken
}

// middle and half width and height, 0..1
export type Taken = { u: number; v: number; w: number; h: number }

// share of a map 430 px wide, the smallest that carries names
const CHAR = 0.0145
const PLATE = 0.0186
const LINE = 0.0188
const SITE = { w: 0.03, h: 0.032 }
const SITE_NEAR = [0]
const NEAR = [0.027, -0.027, 0.055, -0.055]

const touch = (a: Taken, b: Taken) =>
  Math.abs(a.u - b.u) < a.w + b.w && Math.abs(a.v - b.v) < a.h + b.h

export function mapLabels(
  map: string,
  taken: Taken[] = [],
  counts?: Map<string, number>,
): MapLabel[] {
  const all = callouts(map)
  // a wide site has two points: one letter, at the first
  const once = all.filter(([name], i) => all.findIndex(([n]) => n === name) === i)
  const labels: Omit<MapLabel, 'box'>[] = once.map(([name, , u, v]) => {
    const site = name.endsWith(' Site')
    return { text: site ? name[0] : name, u, v, at: { u, v }, site, count: counts?.get(name) }
  })
  const rank = (l: Omit<MapLabel, 'box'>) => (l.site ? Infinity : (l.count ?? 0))
  const placed: MapLabel[] = []
  for (const l of labels.sort((a, b) => (rank(a) === rank(b) ? 0 : rank(b) - rank(a)))) {
    const size = l.site
      ? SITE
      : {
          w: ((l.text.length + (l.count ? 2 + `${l.count}`.length : 0)) * CHAR + PLATE) / 2,
          h: LINE,
        }
    const u = Math.min(Math.max(l.u, size.w), 1 - size.w)
    const free = (l.site ? SITE_NEAR : NEAR)
      .map((d) => ({ ...size, u, v: l.v + d }))
      .find((box) =>
        [...placed.map((p) => p.box), ...(l.site ? [] : taken)].every((b) => !touch(box, b)),
      )
    if (!free && !l.site) continue
    const box = free ?? { ...size, u, v: l.v }
    placed.push({ ...l, u, v: box.v, box })
  }
  return placed
}
