export function placeTags(
  points: { u: number; v: number; text: string }[],
  taken: { x: number; y: number; hw: number }[],
  w: number,
) {
  const out: { text: string; x: number; y: number }[] = []
  const boxes = taken.map((t) => ({ x: t.x, y: t.y, hw: t.hw, hh: 9 }))
  for (const p of points) {
    const hw = (p.text.length * 6.4) / 2 + 4
    const [px, py] = [p.u * w, p.v * w]
    for (const [dx, dy] of [
      [hw + 12, 0],
      [-hw - 12, 0],
      [0, -20],
      [0, 20],
    ]) {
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
