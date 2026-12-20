type Sized = { weight: number; of?: number; rate?: { count: number; total: number } }

export function biggestText(points: Sized[], top: number) {
  const size = (q: Sized) => q.of ?? q.rate?.total ?? 0
  const at = points.some((q) => q.weight === top)
    ? top
    : Math.max(0, ...points.map((q) => q.weight))
  const p = points.filter((q) => q.weight === at).sort((a, b) => size(b) - size(a))[0]
  return p && size(p) ? `${p.of ? p.weight : (p.rate?.count ?? p.weight)}/${size(p)}` : undefined
}
