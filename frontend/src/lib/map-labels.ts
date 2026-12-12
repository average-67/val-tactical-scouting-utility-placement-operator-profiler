/** Callout labels in pixels; one too close to one already placed is skipped, so names never overlap. */
export function placeLabels(callouts: { name: string; cell: number }[], grid: number, w: number, v: { s: number; tx: number; ty: number }) {
  const out: { name: string; x: number; y: number }[] = []
  for (const c of callouts) {
    const half = (c.name.length * 6.6 + 10) / 2
    const [fx, fy] = [(((c.cell % grid) + 0.5) / grid) * v.s + v.tx, ((Math.floor(c.cell / grid) + 0.5) / grid) * v.s + v.ty]
    if (fx < -0.02 || fx > 1.02 || fy < -0.02 || fy > 1.02) continue // panned out of view
    // a label at the border slides inward instead of being cut
    const x = Math.min(w - half - 2, Math.max(half + 2, fx * w))
    const y = Math.min(w - 9, Math.max(9, fy * w))
    if (out.every((p) => Math.abs(p.x - x) > half + (p.name.length * 6.6 + 10) / 2 || Math.abs(p.y - y) > 18)) out.push({ name: c.name, x, y })
  }
  return out
}

/** Tags for the three biggest clusters: first free spot (right, left, above, below) that clears every callout label and every earlier tag; none free, no tag. */
export function placeTags(points: { u: number; v: number; text: string }[], taken: { x: number; y: number; hw: number }[], w: number) {
  const out: { text: string; x: number; y: number }[] = []
  const boxes = taken.map((t) => ({ x: t.x, y: t.y, hw: t.hw, hh: 9 }))
  for (const p of points) {
    const hw = p.text.length * 6.4 / 2 + 4
    const [px, py] = [p.u * w, p.v * w]
    for (const [dx, dy] of [[hw + 12, 0], [-hw - 12, 0], [0, -20], [0, 20]]) {
      const [x, y] = [px + dx, py + dy]
      if (x - hw < 2 || x + hw > w - 2 || y < 9 || y > w - 9) continue
      if (boxes.some((b) => Math.abs(b.x - x) < b.hw + hw && Math.abs(b.y - y) < b.hh + 9)) continue
      boxes.push({ x, y, hw, hh: 9 })
      out.push({ text: p.text, x, y })
      break
    }
  }
  return out
}
