import raw from './callouts.json'

// A named place of a map: name, area, then u and v on the minimap (0..1 from the top left).
// The file is a copy of the backend's data/callouts.json; tests/lib/game/callouts.test.ts keeps them equal.
type Callout = [string, string, number, number]

export const callouts = (map: string) => (raw as unknown as Record<string, Callout[]>)[map] ?? []

export const calloutUv = (map: string, name: string) => {
  const found = callouts(map).find(([n]) => n === name)
  return found && { u: found[2], v: found[3] }
}

// The named place nearest to a point of the minimap.
export const placeAt = (map: string, u: number, v: number) =>
  callouts(map)
    .map(([name, , x, y]) => ({ name, d: (x - u) ** 2 + (y - v) ** 2 }))
    .sort((a, b) => a.d - b.d)[0]?.name ?? 'Open ground'

export type MapLabel = { text: string; u: number; v: number; site: boolean; count?: number }

// What already stands on the map: a mark, as its middle and its half width and height (0..1).
export type Taken = { u: number; v: number; w: number; h: number }

// Text sizes as a share of a map 430 px wide, the smallest that carries names.
const CHAR = 0.0115
const LINE = 0.013
const SITE = { w: 0.03, h: 0.032 }
const NEAR = [0, 0.028, -0.028, 0.05, -0.05]

const touch = (a: Taken, b: Taken) =>
  Math.abs(a.u - b.u) < a.w + b.w && Math.abs(a.v - b.v) < a.h + b.h

// The labels to print on a map: every site as its letter, then the places with a count, then the
// other names as the game has them. One that would cover a mark or another label moves a little up
// or down; with no room there it is left out.
export function mapLabels(
  map: string,
  taken: Taken[] = [],
  counts?: Map<string, number>,
): MapLabel[] {
  const all = callouts(map)
  // a wide site has two points: one letter, at the first
  const once = all.filter(([name], i) => all.findIndex(([n]) => n === name) === i)
  const labels = once.map(([name, , u, v]) => {
    const site = name.endsWith(' Site')
    return { text: site ? name[0] : name, u, v, site, count: counts?.get(name) }
  })
  const rank = (l: MapLabel) => (l.site ? Infinity : (l.count ?? 0))
  const placed: MapLabel[] = []
  const boxes: Taken[] = []
  for (const l of labels.sort((a, b) => (rank(a) === rank(b) ? 0 : rank(b) - rank(a)))) {
    const size = l.site
      ? SITE
      : { w: ((l.text.length + (l.count ? 1 + `${l.count}`.length : 0)) * CHAR) / 2, h: LINE }
    const u = Math.min(Math.max(l.u, size.w), 1 - size.w) // never cut by the edge
    const free = NEAR.map((d) => ({ ...size, u, v: l.v + d })).find((box) =>
      [...boxes, ...(l.site ? [] : taken)].every((b) => !touch(box, b)),
    )
    if (!free && !l.site) continue
    placed.push({ ...l, u, v: free?.v ?? l.v })
    boxes.push(free ?? { ...size, u, v: l.v })
  }
  return placed
}
