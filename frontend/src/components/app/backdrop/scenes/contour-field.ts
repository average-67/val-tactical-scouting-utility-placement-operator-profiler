import { between } from '@/lib/app/random'
import { CELL, RING, RISE } from './contour-const'

export type Rise = {
  x0: number
  y0: number
  kw: number
  kh: number
  k: Float32Array
  born: number
  life: number
  height: number
}

export type Grid = {
  w: number
  h: number
  fixed: Float32Array
  field: Float32Array
  heat: Float32Array
  cols: Float32Array
  rows: Float32Array
}

export type Area = { width: number; height: number }

export function makeGrid({ width, height }: Area): Grid {
  const w = Math.ceil(width / CELL) + 1
  const h = Math.ceil(height / CELL) + 1
  const fixed = new Float32Array(w * h)
  const cols = new Float32Array(w)
  const rows = new Float32Array(h)
  for (let x = 0; x < w; x++) cols[x] = Math.sin(x * CELL * 0.011)
  for (let y = 0; y < h; y++) rows[y] = Math.sin(y * CELL * 0.014)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x * CELL
      const py = y * CELL
      fixed[y * w + x] =
        Math.sin((px + py) * 0.007 + 1.3) + 0.8 * Math.sin(Math.hypot(px - 900, py - 300) * 0.012)
    }
  }
  return {
    w,
    h,
    fixed,
    field: new Float32Array(w * h),
    heat: new Float32Array(w * h).fill(-1),
    cols,
    rows,
  }
}

function bumpKernel(size: number, kw: number) {
  const k = new Float32Array(kw * kw)
  for (let ky = 0; ky < kw; ky++) {
    for (let kx = 0; kx < kw; kx++)
      k[ky * kw + kx] =
        Math.max(0, 1 - ((Math.hypot(kx - kw / 2, ky - kw / 2) * CELL) / (2 * size)) ** 2) ** 3
  }
  return k
}

export function makeRise(now: number, into: number, { width, height }: Area): Rise {
  const size = between(RISE.size)
  const life = between(RISE.life)
  const x0 = Math.floor((Math.random() * width - 2 * size) / CELL)
  const y0 = Math.floor((Math.random() * height - 2 * size) / CELL)
  const kw = Math.ceil((4 * size) / CELL)
  const k = bumpKernel(size, kw)
  return {
    x0,
    y0,
    kw,
    kh: kw,
    k,
    born: now - into * life,
    life,
    height: between(RISE.height) * (Math.random() < 0.5 ? -1 : 1),
  }
}

export function baseField(g: Grid, t: number) {
  const a = 0.55 + 0.45 * Math.cos(t * 0.5)
  const b = 0.55 + 0.45 * Math.cos(t * 0.37 + 1.1)
  const c = 0.6 + 0.4 * Math.cos(t * 0.26 + 2)
  for (let y = 0, i = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++, i++) g.field[i] = a * g.cols[x] + b * g.rows[y] + c * g.fixed[i]
  }
}

function addBump(g: Grid, r: Rise, lift: number) {
  const ky0 = Math.max(0, -r.y0)
  const ky1 = Math.min(r.kh, g.h - r.y0)
  const kx0 = Math.max(0, -r.x0)
  const kx1 = Math.min(r.kw, g.w - r.x0)
  for (let ky = ky0; ky < ky1; ky++) {
    const row = (r.y0 + ky) * g.w + r.x0
    for (let kx = kx0; kx < kx1; kx++) g.field[row + kx] += lift * r.k[ky * r.kw + kx]
  }
}

export function addRises(g: Grid, rises: Rise[], now: number, area: Area) {
  for (let n = 0; n < rises.length; n++) {
    let r = rises[n]
    const age = now - r.born
    if (age >= r.life) r = rises[n] = makeRise(now, 0, area)
    const lift = r.height * Math.sin((Math.PI * Math.max(0, now - r.born)) / r.life)
    addBump(g, r, lift)
  }
}

export type Ring = { x: number; y: number; far: number }

/** Light the dots under the ring; it fades on its way out. */
export function lightRing(g: Grid, { x, y, far }: Ring) {
  const glow = 1 - far / RING.reach
  const from = (at: number) => Math.max(0, Math.floor((at - far - RING.width) / CELL))
  const to = (at: number, end: number) =>
    Math.min(end - 1, Math.ceil((at + far + RING.width) / CELL))
  for (let cy = from(y); cy <= to(y, g.h); cy++)
    for (let cx = from(x); cx <= to(x, g.w); cx++) {
      const off = Math.abs(Math.hypot(cx * CELL - x, cy * CELL - y) - far) / RING.width
      const i = cy * g.w + cx
      if (off < 1) g.heat[i] = Math.max(g.heat[i], glow * (1 - off))
    }
}

export function coolHeat(g: Grid, cool: number) {
  const { heat } = g
  for (let i = 0; i < heat.length; i++) if (heat[i] > -1) heat[i] = Math.max(-1, heat[i] - cool)
}
