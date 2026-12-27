/** Places where the falling snow of `components/app/snow.tsx` comes to rest. */
export type Ledge = {
  /** under the sky of the sidebar, not under the sky of the page */
  boxed: boolean
  box: () => DOMRect | undefined
  /** px from the top of the box down to its snow at this x, if snow can lie there */
  depth: (x: number) => number | undefined
  land: (x: number, size: number) => void
  /** an x of the box that still misses snow */
  gap: () => number | undefined
}
type Place = { ledge: Ledge; box: DOMRect }

const SLACK = 3 // px a page may scroll between two frames without a flake falling through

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

/** The snow that a flake touches on its way from `before` down to `after`: how high it lies there. */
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

/** The x of a place that misses snow, for the wind to carry the next flake to. */
export function aim(places: Place[]) {
  const open = places.flatMap(({ ledge, box }) => {
    const gap = ledge.gap()
    return gap === undefined ? [] : [box.left + gap]
  })
  return open.length ? open[Math.floor(Math.random() * open.length)] : undefined
}
