export type Ledge = {
  boxed: boolean
  box: () => DOMRect | undefined
  depth: (x: number) => number | undefined
  land: (x: number, size: number) => void
  missing: () => number
  gap: () => number | undefined
}
export type Place = { ledge: Ledge; box: DOMRect }

const SLACK = 3

const ledges = new Set<Ledge>()

export const addLedge = (ledge: Ledge) => {
  ledges.add(ledge)
  return () => void ledges.delete(ledge)
}

export const inView = (boxed: boolean, height: number): Place[] =>
  [...ledges].flatMap((ledge) => {
    const box = ledge.boxed === boxed ? ledge.box() : undefined
    return box?.width && box.bottom > 0 && box.top < height ? [{ ledge, box }] : []
  })

export function touch(places: Place[], x: number, before: number, after: number) {
  for (const { ledge, box } of places) {
    const at = x - box.left
    const depth = at >= 0 && at < box.width ? ledge.depth(at) : undefined
    if (depth === undefined) continue
    const y = box.top + depth
    if (before <= y + SLACK && after >= y)
      return { y, land: (size: number) => ledge.land(at, size) }
  }
}

export function aim(places: Place[]) {
  const open = places.filter((p) => p.ledge.missing() > 0)
  let pick = Math.random() * open.reduce((n, p) => n + p.ledge.missing(), 0)
  const place = open.find((p) => (pick -= p.ledge.missing()) <= 0)
  const at = place?.ledge.gap()
  return place && at !== undefined ? { ledge: place.ledge, at } : undefined
}
