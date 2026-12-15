type Sized = { weight: number; of?: number; rate?: { x: number; n: number } }

export function biggestText(points: Sized[], top: number) {
  const size = (q: Sized) => q.of ?? q.rate?.n ?? 0
  const at = points.some((q) => q.weight === top)
    ? top
    : Math.max(0, ...points.map((q) => q.weight))
  const p = points.filter((q) => q.weight === at).sort((a, b) => size(b) - size(a))[0]
  return p && size(p) ? `${p.of ? p.weight : (p.rate?.x ?? p.weight)}/${size(p)}` : undefined
}
