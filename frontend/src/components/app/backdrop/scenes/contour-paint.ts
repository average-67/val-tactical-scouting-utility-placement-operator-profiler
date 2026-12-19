import type { Rgb, SceneContext } from '../scene'
import { CELL, GAP, INK, LIT } from './contour-const'
import type { Grid } from './contour-field'

export type Glyphs = { front: (x: number, y: number) => boolean; fill: number; back: number }

export type Surface = {
  grid: Grid
  img: ImageData
  dpr: number
  ink: Rgb
  brand: Rgb
  glyphs?: Glyphs
}

type Cells = { x0: number; y0: number; x1: number; y1: number }
type Pixels = { X0: number; Y0: number; X1: number; Y1: number }

function litCells({ w, h, heat }: Grid): Cells | undefined {
  let x0 = w
  let x1 = -1
  let y0 = h
  let y1 = -1
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      if (heat[i] <= 0) continue
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  if (x1 < 0) return undefined
  return {
    x0: Math.max(0, x0 - 1),
    y0: Math.max(0, y0 - 1),
    x1: Math.min(w - 2, x1),
    y1: Math.min(h - 2, y1),
  }
}

function pixelBox(b: Cells, canvas: HTMLCanvasElement, dpr: number): Pixels | undefined {
  const X0 = Math.floor(b.x0 * CELL * dpr)
  const X1 = Math.min(canvas.width, Math.ceil((b.x1 + 1) * CELL * dpr))
  const Y0 = Math.floor(b.y0 * CELL * dpr)
  const Y1 = Math.min(canvas.height, Math.ceil((b.y1 + 1) * CELL * dpr))
  return X1 <= X0 || Y1 <= Y0 ? undefined : { X0, Y0, X1, Y1 }
}

type Raster = {
  data: Uint8ClampedArray
  W: number
  step: number
  box: Pixels
  front: number[]
  back: number[]
  surface: Surface
}

type Quad = { a: number; b: number; c: number; d: number }

const bilinear = (q: Quad, fx: number, fy: number) =>
  (q.a * (1 - fx) + q.b * fx) * (1 - fy) + (q.c * (1 - fx) + q.d * fx) * fy

function rasterCell(r: Raster, x: number, y: number) {
  const { grid, dpr, glyphs } = r.surface
  const { heat, field, w } = grid
  const i = y * w + x
  const near: Quad = { a: heat[i], b: heat[i + 1], c: heat[i + w], d: heat[i + w + 1] }
  if (near.a <= 0 && near.b <= 0 && near.c <= 0 && near.d <= 0) return
  const value: Quad = {
    a: field[i] * GAP,
    b: field[i + 1] * GAP,
    c: field[i + w] * GAP,
    d: field[i + w + 1] * GAP,
  }
  const { step, box, W, data } = r
  const pyEnd = Math.min(box.Y1, Math.ceil((y + 1) * step))
  const pxEnd = Math.min(box.X1, Math.ceil((x + 1) * step))
  for (let py = Math.ceil(y * step); py < pyEnd; py++) {
    const fy = py / step - y
    for (let px = Math.ceil(x * step); px < pxEnd; px++) {
      const fx = px / step - x
      if (bilinear(near, fx, fy) <= 0) continue
      const v = bilinear(value, fx, fy)
      const c = (glyphs ? glyphs.front(px / dpr, py / dpr) : Math.floor(v) % 2 === 0)
        ? r.front
        : r.back
      const o = (py * W + px) * 4
      data[o] = c[0]
      data[o + 1] = c[1]
      data[o + 2] = c[2]
      data[o + 3] = c[3]
    }
  }
}

export function fill(c: SceneContext, s: Surface, boost: number) {
  const b = litCells(s.grid)
  if (!b) return
  const box = pixelBox(b, c.canvas, s.dpr)
  if (!box) return
  const W = c.canvas.width
  const data = s.img.data
  for (let py = box.Y0; py < box.Y1; py++)
    data.fill(0, (py * W + box.X0) * 4, (py * W + box.X1) * 4)
  const { glyphs, brand, ink } = s
  const raster: Raster = {
    data,
    W,
    step: CELL * s.dpr,
    box,
    front: [brand[0], brand[1], brand[2], 255 * Math.min(1, (glyphs?.fill ?? LIT.fill) * boost)],
    back: [ink[0], ink[1], ink[2], 255 * Math.min(1, (glyphs?.back ?? LIT.back) * boost)],
    surface: s,
  }
  for (let y = b.y0; y <= b.y1; y++) {
    for (let x = b.x0; x <= b.x1; x++) rasterCell(raster, x, y)
  }
  c.ctx.putImageData(s.img, 0, 0, box.X0, box.Y0, box.X1 - box.X0, box.Y1 - box.Y0)
}

type Corners = { tl: number; tr: number; bl: number; br: number; X: number; Y: number }

const pathIndex = (near: number) => (near > 0.05 ? 1 + Math.min(3, Math.floor(near * 4)) : 0)

function crossings(pts: number[], q: Corners, k: number) {
  const { tl, tr, bl, br, X, Y } = q
  pts.length = 0
  if (tl < k !== tr < k) pts.push(X + ((k - tl) / (tr - tl)) * CELL, Y)
  if (tr < k !== br < k) pts.push(X + CELL, Y + ((k - tr) / (br - tr)) * CELL)
  if (bl < k !== br < k) pts.push(X + ((k - bl) / (br - bl)) * CELL, Y + CELL)
  if (tl < k !== bl < k) pts.push(X, Y + ((k - tl) / (bl - tl)) * CELL)
}

function drawCrossings(path: Path2D, pts: number[], q: Corners, k: number) {
  if (pts.length === 4) {
    path.moveTo(pts[0], pts[1])
    path.lineTo(pts[2], pts[3])
  } else if (pts.length === 8) {
    const cut = (q.tl + q.tr + q.bl + q.br) / 4 < k === q.tl < k
    path.moveTo(pts[0], pts[1])
    path.lineTo(cut ? pts[2] : pts[6], cut ? pts[3] : pts[7])
    path.moveTo(pts[4], pts[5])
    path.lineTo(cut ? pts[6] : pts[2], cut ? pts[7] : pts[3])
  }
}

function tracePaths({ w, h, field, heat }: Grid) {
  const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D()]
  const pts: number[] = []
  const q: Corners = { tl: 0, tr: 0, bl: 0, br: 0, X: 0, Y: 0 }
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const i = y * w + x
      q.tl = field[i] * GAP
      q.tr = field[i + 1] * GAP
      q.bl = field[i + w] * GAP
      q.br = field[i + w + 1] * GAP
      q.X = x * CELL
      q.Y = y * CELL
      const lo = Math.min(q.tl, q.tr, q.bl, q.br)
      const hi = Math.max(q.tl, q.tr, q.bl, q.br)
      if (Math.floor(lo) === Math.floor(hi)) continue
      const near = Math.max(0, (heat[i] + heat[i + 1] + heat[i + w] + heat[i + w + 1]) / 4)
      const path = paths[pathIndex(near)]
      for (let k = Math.floor(lo) + 1; k <= hi; k++) {
        crossings(pts, q, k)
        drawCrossings(path, pts, q, k)
      }
    }
  }
  return paths
}

export function lines(c: SceneContext, s: Surface, boost: number) {
  const paths = tracePaths(s.grid)
  c.ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0)
  c.ctx.lineWidth = 2
  paths.forEach((path, n) => {
    const [rgb, a] = n === 0 ? [s.ink, INK] : [s.brand, INK + ((n - 0.5) / 4) * LIT.line]
    c.ctx.strokeStyle = `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]} / ${Math.min(1, a * boost)})`
    c.ctx.stroke(path)
  })
  c.ctx.setTransform(1, 0, 0, 1, 0, 0)
}
