import type { Rgb, Scene, SceneContext } from '@/components/app/backdrop/scene'
import { between } from '@/lib/app/random'
import { INK, LIT } from './contour-const'
import { contour } from './contour'

const GLYPHS = ['111100111101111', '111001001010010']
const AREA = 30000
const PIXEL = [6, 9]
const SPEED = [10, 28]

type Mark = { x: number; y: number; pixel: number; speed: number }

const place = (height: number, x: number): Mark => {
  const pixel = Math.round(between(PIXEL))
  return { x, y: Math.random() * (height - 5 * pixel), pixel, speed: between(SPEED) }
}

const lit = (col: number, row: number) =>
  col !== 3 && GLYPHS[col < 3 ? 0 : 1][row * 3 + (col % 4)] === '1'

const draw = (c: SceneContext, [r, g, b]: Rgb, alpha: number, m: Mark) => {
  c.ctx.fillStyle = `rgb(${r} ${g} ${b} / ${Math.min(1, alpha * (c.light ? 1.3 : 1))})`
  const [x, y] = [Math.round(m.x), Math.round(m.y)]
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 7; col++)
      if (lit(col, row)) c.ctx.fillRect(x + col * m.pixel, y + row * m.pixel, m.pixel, m.pixel)
  }
}

export function numbers(): Scene {
  let marks: Mark[] = []
  let mask = new Uint8Array(0)
  let width = 0
  const waves = contour({
    front: (x, y) => mask[Math.floor(y) * width + Math.floor(x)] === 1,
    fill: LIT.line,
    back: INK,
  })
  const stamp = (height: number) => {
    mask.fill(0)
    for (const m of marks) {
      const [x, y] = [Math.round(m.x), Math.round(m.y)]
      for (let row = 0; row < 5 * m.pixel; row++) {
        for (let col = 0; col < 7 * m.pixel; col++) {
          const [px, py] = [x + col, y + row]
          if (
            px >= 0 &&
            px < width &&
            py >= 0 &&
            py < height &&
            lit(Math.floor(col / m.pixel), Math.floor(row / m.pixel))
          )
            mask[py * width + px] = 1
        }
      }
    }
  }
  return {
    layout(c) {
      waves.layout(c)
      const widened = c.width !== width
      width = c.width
      mask = new Uint8Array(c.width * c.height)
      if (!widened) return
      marks = Array.from({ length: Math.max(4, Math.round((c.width * c.height) / AREA)) }, () =>
        place(c.height, Math.random() * c.width),
      )
    },
    frame(c, now, dt) {
      marks = marks.map((m) => {
        const x = m.x + (m.speed * dt) / 1000
        return x > c.width ? place(c.height, -7 * m.pixel) : { ...m, x }
      })
      stamp(c.height)
      waves.frame(c, now, dt)
      c.ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0)
      c.ctx.globalCompositeOperation = 'destination-over'
      for (const m of marks) draw(c, c.colours.ink, INK, m)
      c.ctx.globalCompositeOperation = 'source-over'
      c.ctx.setTransform(1, 0, 0, 1, 0, 0)
    },
  }
}
