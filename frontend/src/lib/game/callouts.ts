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
const NEAR = [0.027, -0.027]
const FAR = [0.055, -0.055]
const BESIDE = 0.012
const CORNER = 0.9
const DOT = 0.006
const SPAWN_SIGN = 2

const touch = (a: Taken, b: Taken) =>
  Math.abs(a.u - b.u) < a.w + b.w && Math.abs(a.v - b.v) < a.h + b.h

const inside = ({ u, v, w, h }: Taken) => u >= w && u <= 1 - w && v >= h && v <= 1 - h

type Placing = Omit<MapLabel, 'box'>

const letters = ({ text, count }: Placing) =>
  text.length + (text.endsWith(' spawn') ? SPAWN_SIGN : 0) + (count ? 2 + `${count}`.length : 0)

function spots(l: Placing, size: Pick<Taken, 'w' | 'h'>): Taken[] {
  const u = Math.min(Math.max(l.u, size.w), 1 - size.w)
  if (l.site) return [{ ...size, u, v: l.v }]
  const over = (d: number) => ({ ...size, u, v: l.v + d })
  const sides = (shift: number, rows: number[]) =>
    rows.flatMap((d) => [shift, -shift].map((x) => ({ ...size, u: l.u + x, v: l.v + d })))
  return [
    ...NEAR.map(over),
    ...sides(size.w * CORNER, NEAR),
    ...sides(size.w + BESIDE, [0, LINE, -LINE]),
    ...FAR.map(over),
  ].filter(inside)
}

export function mapLabels(
  map: string,
  taken: Taken[] = [],
  counts?: Map<string, number>,
): MapLabel[] {
  const all = callouts(map)
  // a wide site has two points: one letter, at the first
  const once = all.filter(([name], i) => all.findIndex(([n]) => n === name) === i)
  const labels: Placing[] = once.map(([name, , u, v]) => {
    const site = name.endsWith(' Site')
    return { text: site ? name[0] : name, u, v, at: { u, v }, site, count: counts?.get(name) }
  })
  const rank = (l: Placing) => (l.site ? Infinity : (l.count ?? 0))
  const placed: MapLabel[] = []
  const first = (a: Placing, b: Placing) => rank(b) - rank(a) || b.u - a.u
  for (const l of labels.sort(first)) {
    const size = l.site
      ? SITE
      : {
          w: (letters(l) * CHAR + PLATE) / 2,
          h: LINE,
        }
    const near = spots(l, size)
    const busy = [...placed.map((p) => p.box), ...(l.site ? [] : taken)]
    const free = near.filter((box) => busy.every((b) => !touch(box, b)))
    const dots = labels.filter((o) => !o.site && o !== l).map((o) => ({ ...o.at, w: DOT, h: DOT }))
    const clear = free.find((box) => dots.every((d) => !touch(box, d)))
    const box = clear ?? free[0] ?? (l.site ? near[0] : undefined)
    if (box) placed.push({ ...l, u: box.u, v: box.v, box })
  }
  return placed
}
