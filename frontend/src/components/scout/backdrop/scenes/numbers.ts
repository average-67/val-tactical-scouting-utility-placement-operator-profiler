import type { Rgb, Scene, SceneContext } from '../scene'
import { INK, LIT } from './contour'

const GLYPHS = ['111100111101111', '111001001010010']
const AREA = 90000
const PIXEL = [3, 6]
const SPEED = [10, 28]
const REACH = 140

export type Mark = { x: number; y: number; pixel: number; speed: number }

const between = ([a, b]: number[]) => a + Math.random() * (b - a)

const place = (height: number, x: number): Mark => {
  const pixel = Math.round(between(PIXEL))
  return { x, y: Math.random() * (height - 5 * pixel), pixel, speed: between(SPEED) }
}

export const nearness = (m: Mark, x: number, y: number) => {
  const d = Math.hypot(Math.max(m.x - x, 0, x - m.x - 7 * m.pixel), Math.max(m.y - y, 0, y - m.y - 5 * m.pixel))
  return d >= REACH ? 0 : 1 - (d / REACH) ** LIT.round
}

export const lit = (col: number, row: number) => col !== 3 && GLYPHS[col < 3 ? 0 : 1][row * 3 + (col % 4)] === '1'

const layer = (c: SceneContext, [r, g, b]: Rgb, alpha: number, m: Mark, on: boolean) => {
  c.ctx.fillStyle = `rgb(${r} ${g} ${b} / ${Math.min(1, alpha * (c.light ? 1.3 : 1))})`
  const [x, y] = [Math.round(m.x), Math.round(m.y)]
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 7; col++) if (lit(col, row) === on) c.ctx.fillRect(x + col * m.pixel, y + row * m.pixel, m.pixel, m.pixel)
  }
}

const draw = (c: SceneContext, m: Mark) => {
  const near = c.pointer.on ? nearness(m, c.pointer.x, c.pointer.y) : 0
  if (near <= 0) return layer(c, c.colours.ink, INK, m, true)
  layer(c, c.colours.ink, LIT.back * near, m, false)
  layer(c, c.colours.brand, INK + LIT.line * near, m, true)
}

export function numbers(): Scene {
  let marks: Mark[] = []
  return {
    layout(c) {
      marks = Array.from({ length: Math.max(4, Math.round((c.width * c.height) / AREA)) }, () => place(c.height, Math.random() * c.width))
    },
    frame(c, _now, dt) {
      c.ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0)
      c.ctx.clearRect(0, 0, c.width, c.height)
      marks = marks.map((m) => {
        const x = m.x + (m.speed * dt) / 1000
        return x > c.width ? place(c.height, -7 * m.pixel) : { ...m, x }
      })
      for (const m of marks) draw(c, m)
      c.ctx.setTransform(1, 0, 0, 1, 0, 0)
    },
  }
}
