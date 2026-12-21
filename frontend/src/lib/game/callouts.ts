import raw from './callouts.json'

// A named place of a map: name, area, then u and v on the minimap (0..1 from the top left).
// The file is a copy of the backend's data/callouts.json; tests/lib/game/callouts.test.ts keeps them equal.
type Callout = [string, string, number, number]

export const callouts = (map: string) => (raw as unknown as Record<string, Callout[]>)[map] ?? []

export const calloutUv = (map: string, name: string) => {
  const found = callouts(map).find(([n]) => n === name)
  return found && { u: found[2], v: found[3] }
}

export type MapLabel = { text: string; u: number; v: number; site: boolean }

// How close two labels may stand, as a share of the map's width and height.
const GAP_U = 0.13
const GAP_V = 0.05

// The labels to print on a map: every site as its letter, then the other places that do not
// touch a label already there.
export function mapLabels(map: string): MapLabel[] {
  const all = callouts(map).map(([name, , u, v]) => {
    const site = name.endsWith(' Site')
    return { text: site ? name[0] : name.replace(/^[ABC] /, '').replace(/ spawn$/, ''), u, v, site }
  })
  const placed: MapLabel[] = []
  for (const l of all.sort((a, b) => Number(b.site) - Number(a.site)))
    if (l.site || placed.every((p) => Math.abs(p.u - l.u) >= GAP_U || Math.abs(p.v - l.v) >= GAP_V))
      placed.push(l)
  return placed
}
