import type { Rgb, Scene, SceneContext } from '../scene'
import { contour, INK, LIT } from './contour'

const GLYPHS = ['111100111101111', '111001001010010']
const AREA = 90000
const PIXEL = [3, 6]
const SPEED = [10, 28]

export type Mark = { x: number; y: number; pixel: number; speed: number }

const between = ([a, b]: number[]) => a + Math.random() * (b - a)

const place = (height: number, x: number): Mark => {
  const pixel = Math.round(between(PIXEL))
  return { x, y: Math.random() * (height - 5 * pixel), pixel, speed: between(SPEED) }
}

export const lit = (col: number, row: number) => col !== 3 && GLYPHS[col < 3 ? 0 : 1][row * 3 + (col % 4)] === '1'

const draw = (c: SceneContext, [r, g, b]: Rgb, alpha: number, m: Mark) => {
  c.ctx.fillStyle = `rgb(${r} ${g} ${b} / ${Math.min(1, alpha * (c.light ? 1.3 : 1))})`
  const [x, y] = [Math.round(m.x), Math.round(m.y)]
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 7; col++) if (lit(col, row)) c.ctx.fillRect(x + col * m.pixel, y + row * m.pixel, m.pixel, m.pixel)
  }
}

export function numbers(): Scene {
  const waves = contour({ lit: false })
  let marks: Mark[] = []
  return {
    layout(c) {
      waves.layout(c)
      marks = Array.from({ length: Math.max(4, Math.round((c.width * c.height) / AREA)) }, () => place(c.height, Math.random() * c.width))
    },
    frame(c, now, dt) {
      waves.frame(c, now, dt)
      c.ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0)
      marks = marks.map((m) => {
        const x = m.x + (m.speed * dt) / 1000
        return x > c.width ? place(c.height, -7 * m.pixel) : { ...m, x }
      })
      for (const m of marks) {
        const near = waves.heatIn(m.x, m.y, m.x + 7 * m.pixel, m.y + 5 * m.pixel)
        if (near > 0) draw(c, c.colours.brand, INK + LIT.line * near, m)
        else draw(c, c.colours.ink, INK, m)
      }
      c.ctx.setTransform(1, 0, 0, 1, 0, 0)
    },
  }
}
