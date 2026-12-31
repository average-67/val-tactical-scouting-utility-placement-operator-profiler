export type Bite = { at: number; x: number; y: number; big?: boolean }
type Point = { x: number; y: number }

const APART = 2

export const bitesPath = (bites: Bite[]) =>
  bites
    .map(({ x, y, big }) =>
      big ? `M${x - 4} 0h9v${y + 2}h-1v1h-7v-1h-1z` : `M${x - 1} 0h4v${y + 2}h-4z`,
    )
    .join('')

export function sweep(bites: Bite[], from: Point, to: Point, at: number): Bite[] {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / APART))
  const next = [...bites]
  for (let i = 1; i <= steps; i++) {
    const x = Math.floor(from.x + ((to.x - from.x) * i) / steps)
    const y = Math.floor(from.y + ((to.y - from.y) * i) / steps)
    if (!next.some((b) => Math.abs(b.x - x) < APART && Math.abs(b.y - y) < APART))
      next.push({ at, x, y })
  }
  return next.length === bites.length ? bites : next
}
