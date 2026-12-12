import type { Scene, SceneContext } from '../scene'

const GLYPHS = ['111100111101111', '111001001010010']
const AREA = 90000
const PIXEL = [3, 6]
const SPEED = [10, 28]
const INK = [0.05, 0.1]
const BRAND = { share: 0.2, alpha: 0.16 }

type Mark = { x: number; y: number; pixel: number; speed: number; alpha: number; brand: boolean }

const between = ([a, b]: number[]) => a + Math.random() * (b - a)

const place = (height: number, x: number): Mark => {
  const pixel = Math.round(between(PIXEL))
  const brand = Math.random() < BRAND.share
  return { x, y: Math.random() * (height - 5 * pixel), pixel, speed: between(SPEED), alpha: brand ? BRAND.alpha : between(INK), brand }
}

const draw = (c: SceneContext, m: Mark) => {
  const [r, g, b] = m.brand ? c.colours.brand : c.colours.ink
  c.ctx.fillStyle = `rgb(${r} ${g} ${b} / ${Math.min(1, m.alpha * (c.light ? 1.3 : 1))})`
  const [x, y] = [Math.round(m.x), Math.round(m.y)]
  GLYPHS.forEach((glyph, digit) => {
    for (let i = 0; i < glyph.length; i++) if (glyph[i] === '1') c.ctx.fillRect(x + (digit * 4 + (i % 3)) * m.pixel, y + Math.floor(i / 3) * m.pixel, m.pixel, m.pixel)
  })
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
