type Sized = { weight: number; of?: number; rate?: { x: number; n: number } }

export function biggestText(points: Sized[], top: number) {
  const size = (q: Sized) => q.of ?? q.rate?.n ?? 0
  const p = points.filter((q) => q.weight === top).sort((a, b) => size(b) - size(a))[0]
  const n = p?.of ?? p?.rate?.n
  return n ? `${p?.rate && !p.of ? p.rate.x : top}/${n}` : `${top}`
}
