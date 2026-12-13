import type { Rgb, Scene, SceneContext } from '../scene'
import { contour, INK, LIT } from './contour'

const GLYPHS = ['111100111101111', '111001001010010']
const AREA = 20000
const PIXEL = [6, 9]
const SPEED = [10, 28]
const GLOW = { in: 150, out: 500 }

export type Mark = { x: number; y: number; pixel: number; speed: number; glow: number }

const between = ([a, b]: number[]) => a + Math.random() * (b - a)

const place = (height: number, x: number): Mark => {
  const pixel = Math.round(between(PIXEL))
  return { x, y: Math.random() * (height - 5 * pixel), pixel, speed: between(SPEED), glow: 0 }
}

export const lit = (col: number, row: number) => col !== 3 && GLYPHS[col < 3 ? 0 : 1][row * 3 + (col % 4)] === '1'

const draw = (c: SceneContext, [r, g, b]: Rgb, alpha: number, m: Mark) => {
  c.ctx.fillStyle = `rgb(${r} ${g} ${b} / ${Math.min(1, alpha * (c.light ? 1.3 : 1))})`
  const [x, y] = [Math.round(m.x), Math.round(m.y)]
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 7; col++) if (lit(col, row)) c.ctx.fillRect(x + col * m.pixel, y + row * m.pixel, m.pixel, m.pixel)
  }
}

export const glowStep = (glow: number, on: boolean, dt: number) => (on ? Math.min(1, glow + dt / GLOW.in) : Math.max(0, glow - dt / GLOW.out))

const mix = (a: Rgb, b: Rgb, s: number): Rgb => a.map((v, i) => Math.round(v + (b[i] - v) * s))

export function numbers(): Scene {
  let marks: Mark[] = []
  const waves = contour({ back: INK })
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
        const glow = glowStep(m.glow, waves.heatIn(m.x, m.y, m.x + 7 * m.pixel, m.y + 5 * m.pixel) > 0, dt)
        return x > c.width ? place(c.height, -7 * m.pixel) : { ...m, x, glow }
      })
      for (const m of marks) {
        const s = m.glow * m.glow * (3 - 2 * m.glow)
        draw(c, mix(c.colours.ink, c.colours.brand, s), INK + (LIT.fill - INK) * s, m)
      }
      c.ctx.setTransform(1, 0, 0, 1, 0, 0)
    },
  }
}
