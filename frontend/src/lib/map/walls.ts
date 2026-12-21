import { mapImage } from '@/lib/game/val-assets'

// Where a minimap can be seen across: 1 = open floor, 0 = a wall line or off the map.
export type Floor = { size: number; open: Uint8Array }

const WALL = 215 // a wall is drawn near white, the floor and its boxes in mid grey

export function floorOf(size: number, rgba: Uint8ClampedArray): Floor {
  const open = new Uint8Array(size * size)
  for (let i = 0; i < open.length; i++) {
    const at = i * 4
    const light = (rgba[at] + rgba[at + 1] + rgba[at + 2]) / 3
    open[i] = rgba[at + 3] > 128 && light < WALL ? 1 : 0
  }
  return { size, open }
}

export async function loadFloor(map: string): Promise<Floor | null> {
  const img = new Image()
  img.src = mapImage(map)
  await img.decode()
  const size = img.naturalWidth
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d', { willReadFrequently: true })
  if (!g) return null
  g.drawImage(img, 0, 0)
  return floorOf(size, g.getImageData(0, 0, size, size).data)
}

const isOpen = (f: Floor, u: number, v: number) => {
  const [x, y] = [Math.floor(u * f.size), Math.floor(v * f.size)]
  return x >= 0 && y >= 0 && x < f.size && y < f.size && f.open[y * f.size + x] === 1
}

// How far one can see from a point along `deg` (0 = right, 90 = down) before a wall, up to `max`.
export function sightLength(f: Floor, u: number, v: number, deg: number, max: number) {
  const a = (deg * Math.PI) / 180
  const [dx, dy, step] = [Math.cos(a), Math.sin(a), 1 / f.size]
  let r = 0
  while (r < max && isOpen(f, u + dx * r, v + dy * r)) r += step
  return Math.min(r, max)
}

const TRIES = 9

// The API places a holder by the cell of a grid, not the exact point: take the open point of the
// cell that sees furthest along the line they killed on (up to `reach`), nearest the middle first.
export function standPoint(
  f: Floor,
  at: { u: number; v: number },
  cell: number,
  deg: number,
  reach: number,
) {
  let best = { ...at, seen: sightLength(f, at.u, at.v, deg, reach), off: 0 }
  for (let i = 0; i < TRIES * TRIES; i++) {
    const [dx, dy] = [(i % TRIES) / (TRIES - 1) - 0.5, Math.floor(i / TRIES) / (TRIES - 1) - 0.5]
    const [u, v, off] = [at.u + dx * cell, at.v + dy * cell, Math.hypot(dx, dy)]
    const seen = sightLength(f, u, v, deg, reach)
    if (seen > best.seen + 0.01 || (seen > best.seen - 0.001 && off < best.off))
      best = { u, v, seen, off }
  }
  return { u: best.u, v: best.v }
}
