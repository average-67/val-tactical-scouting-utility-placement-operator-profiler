import { between } from '@/lib/app/random'
import { CELL, LIT } from './contour-const'
import type { Grid } from './contour-field'

export type Pointer = {
  x: number
  y: number
  lx: number
  ly: number
  size: number
  bx: number
  by: number
  px: number
  py: number
  cx: number
  cy: number
  vx: number
  vy: number
  ox: number
  oy: number
  cos: number
  sin: number
  oval: number
}

export const newPointer = (): Pointer => ({
  x: -1e4,
  y: -1e4,
  lx: -1e4,
  ly: -1e4,
  size: LIT.min,
  bx: 0,
  by: 0,
  px: 0,
  py: 0,
  cx: 0,
  cy: 0,
  vx: 0,
  vy: 0,
  ox: 0,
  oy: 0,
  cos: 1,
  sin: 0,
  oval: 1,
})

export const restartPointer = (p: Pointer, x: number, y: number) =>
  Object.assign(p, {
    bx: x,
    by: y,
    px: x,
    py: y,
    cx: 0,
    cy: 0,
    vx: 0,
    vy: 0,
    ox: 0,
    oy: 0,
    lx: -1e4,
    ly: -1e4,
  })

const edgeAt = (reach: number, a: number, phase: number) =>
  reach *
  (1 + LIT.wobble[0] * Math.sin(3 * a + phase) + LIT.wobble[1] * Math.sin(5 * a - phase * 1.3))

function stamp(g: Grid, p: Pointer, cx: number, cy: number) {
  const reach = LIT.reach * p.size
  const r = reach * (1 + LIT.wobble[0] + LIT.wobble[1])
  const phase = performance.now() / 900
  const x0 = Math.max(0, Math.floor((cx - r) / CELL))
  const x1 = Math.min(g.w - 1, Math.ceil((cx + r) / CELL))
  const y0 = Math.max(0, Math.floor((cy - r) / CELL))
  const y1 = Math.min(g.h - 1, Math.ceil((cy + r) / CELL))
  for (let y = y0; y <= y1; y++) {
    const dy = y * CELL - cy
    for (let x = x0; x <= x1; x++) {
      const dx = x * CELL - cx
      const along = dx * p.cos + dy * p.sin
      const across = (dy * p.cos - dx * p.sin) / p.oval
      const d = Math.sqrt(along * along + across * across)
      if (d >= r) continue
      const edge = edgeAt(reach, Math.atan2(across, along), phase)
      const v = 1 - (d / edge) ** LIT.round
      const i = y * g.w + x
      if (v > g.heat[i]) g.heat[i] = v
    }
  }
}

function trail(g: Grid, p: Pointer) {
  const from = p.lx < -1e3 ? { x: p.bx, y: p.by } : { x: p.lx, y: p.ly }
  const steps = Math.max(1, Math.ceil(Math.hypot(p.bx - from.x, p.by - from.y) / LIT.step))
  for (let k = 1; k <= steps; k++)
    stamp(g, p, from.x + ((p.bx - from.x) * k) / steps, from.y + ((p.by - from.y) * k) / steps)
  p.lx = p.bx
  p.ly = p.by
}

function follow(p: Pointer, s: number) {
  p.cx += ((p.x - p.px) / s - p.cx) * 0.5
  p.cy += ((p.y - p.py) / s - p.cy) * 0.5
  p.px = p.x
  p.py = p.y
  if (Math.hypot(p.cx, p.cy) >= Math.hypot(p.vx, p.vy)) {
    p.vx = p.cx
    p.vy = p.cy
    return
  }
  const keep = Math.exp(-s / ((LIT.coast * (p.size - LIT.min)) / (1 - LIT.min)))
  p.vx = p.cx + (p.vx - p.cx) * keep
  p.vy = p.cy + (p.vy - p.cy) * keep
}

function slip(p: Pointer, s: number) {
  const home = Math.exp(-s / LIT.home)
  p.ox = (p.ox + (p.vx - p.cx) * s) * home
  p.oy = (p.oy + (p.vy - p.cy) * s) * home
  const room = LIT.reach * p.size * LIT.slip
  const off = Math.hypot(p.ox, p.oy)
  if (off > room) {
    p.ox *= room / off
    p.oy *= room / off
  }
  return room
}

function aim(p: Pointer, room: number) {
  const ahead = Math.min(LIT.lead, room / Math.max(1, Math.hypot(p.cx, p.cy)))
  p.bx = p.x + p.ox + p.cx * ahead
  p.by = p.y + p.oy + p.cy * ahead
}

const isMoving = (p: Pointer) =>
  Math.hypot(p.cx, p.cy) > LIT.settle || Math.hypot(p.vx - p.cx, p.vy - p.cy) > LIT.glide

function resize(p: Pointer, s: number) {
  const target = LIT.slow + (1 - LIT.slow) * Math.min(1, Math.hypot(p.vx, p.vy) / LIT.fast)
  p.size += Math.max((-s * 1000) / LIT.shrink, Math.min((s * 1000) / LIT.grow, target - p.size))
}

function rest(p: Pointer) {
  const tilt = Math.random() * Math.PI
  p.size = LIT.min
  p.cos = Math.cos(tilt)
  p.sin = Math.sin(tilt)
  p.oval = between(LIT.oval)
}

export function glide(g: Grid, p: Pointer, s: number) {
  follow(p, s)
  aim(p, slip(p, s))
  if (!isMoving(p)) return rest(p)
  resize(p, s)
  trail(g, p)
}
