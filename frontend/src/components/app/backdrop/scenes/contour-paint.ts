import type { Rgb, SceneContext } from '../scene'
import { CELL, DOT, GAP, INK, LIT, SHADE } from './contour-const'
import type { Grid } from './contour-field'

export type Glyphs = { front: (x: number, y: number) => boolean; fill: number; back: number }

export type Surface = {
  grid: Grid
  dpr: number
  ink: Rgb
  brand: Rgb
  glyphs?: Glyphs
}

const pathIndex = (near: number) => (near > 0.05 ? 1 + Math.min(3, Math.floor(near * 4)) : 0)

const rgba = ([r, g, b]: Rgb, a: number) => `rgb(${r} ${g} ${b} / ${Math.min(1, a)})`

type Dots = { front: number[]; back: number[]; lines: number[][]; shade: number[] }

function paint(ctx: CanvasRenderingContext2D, s: Surface, boost: number, d: Dots) {
  const fill = (colour: string, dots: number[]) => {
    ctx.fillStyle = colour
    for (let i = 0; i < dots.length; i += 3)
      ctx.fillRect(dots[i], dots[i + 1], dots[i + 2], dots[i + 2])
  }
  fill(rgba(s.ink, SHADE.ink * boost), d.shade)
  fill(rgba(s.brand, (s.glyphs?.fill ?? LIT.fill) * boost), d.front)
  fill(rgba(s.ink, (s.glyphs?.back ?? LIT.back) * boost), d.back)
  d.lines.forEach((dots, n) =>
    fill(
      n === 0
        ? rgba(s.ink, INK * boost)
        : rgba(s.brand, (INK + ((n - 0.5) / 4) * LIT.line) * boost),
      dots,
    ),
  )
}

// One square dot per grid cell: a cell a contour crosses is a line dot, a lit cell under the pointer is a fill dot.
// Above each line the dots shrink away as halftone, which shades the hill.
export function pixels(c: SceneContext, s: Surface, boost: number) {
  const { w, h, field, heat } = s.grid
  const { glyphs, dpr } = s
  const lines: number[][] = [[], [], [], [], []]
  const front: number[] = []
  const back: number[] = []
  const shade: number[] = []
  const step = CELL * dpr
  const dot = Math.max(1, Math.round(DOT * dpr))
  const pad = Math.round((step - dot) / 2)
  for (let y = 0; y < h - 1; y++) {
    const Y = Math.round(y * step) + pad
    for (let x = 0; x < w - 1; x++) {
      const i = y * w + x
      const tl = field[i] * GAP
      const tr = field[i + 1] * GAP
      const bl = field[i + w] * GAP
      const br = field[i + w + 1] * GAP
      const X = Math.round(x * step) + pad
      const crossed = Math.floor(Math.min(tl, tr, bl, br)) !== Math.floor(Math.max(tl, tr, bl, br))
      const near = Math.max(0, (heat[i] + heat[i + 1] + heat[i + w] + heat[i + w + 1]) / 4)
      if (crossed && !glyphs) {
        lines[pathIndex(near)].push(X, Y, dot)
        continue
      }
      if (Math.max(heat[i], heat[i + 1], heat[i + w], heat[i + w + 1]) <= 0) {
        const rise = (tl - Math.floor(tl)) / SHADE.reach
        const size = glyphs ? 0 : Math.round(dot * (1 - rise))
        if (size > 0) shade.push(X + ((dot - size) >> 1), Y + ((dot - size) >> 1), size)
        continue
      }
      const lit = glyphs
        ? glyphs.front((x + 0.5) * CELL, (y + 0.5) * CELL)
        : Math.floor(tl) % 2 === 0
      ;(lit ? front : back).push(X, Y, dot)
    }
  }
  paint(c.ctx, s, boost, { front, back, lines, shade })
}
