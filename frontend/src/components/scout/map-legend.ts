type Sized = { weight: number; of?: number; rate?: { x: number; n: number } }

export function biggestText(points: Sized[], top: number) {
  const p = points.find((q) => q.weight === top)
  const n = p?.of ?? p?.rate?.n
  return n ? `${p?.rate && !p.of ? p.rate.x : top}/${n}` : `${top}`
}
