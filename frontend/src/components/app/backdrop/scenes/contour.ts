import type { Scene, SceneContext } from '../scene'
import { DRIFT, LIT, PACE, RISE } from './contour-const'
import {
  type Area,
  type Rise,
  addRises,
  baseField,
  coolHeat,
  makeGrid,
  makeRise,
} from './contour-field'
import { type Glyphs, type Surface, fill, lines } from './contour-paint'
import { glide, newPointer, restartPointer } from './contour-pointer'

export function contour(glyphs?: Glyphs): Scene {
  let area: Area = { width: 0, height: 0 }
  let surface: Surface | undefined
  let rises: Rise[] = []
  let t = 0
  let clock = 0
  let gliding = false
  const pointer = newPointer()

  const paint = (c: SceneContext, s: Surface, dt: number) => {
    const boost = c.light ? 1.3 : 1
    c.ctx.clearRect(0, 0, c.canvas.width, c.canvas.height)
    fill(c, s, boost)
    if (!glyphs) lines(c, s, boost)
    coolHeat(s.grid, dt / LIT.fade)
  }

  return {
    layout(c) {
      area = { width: c.width, height: c.height }
      surface = {
        grid: makeGrid(area),
        img: c.ctx.createImageData(c.canvas.width, c.canvas.height),
        dpr: c.dpr,
        ink: c.colours.ink,
        brand: c.colours.brand,
        glyphs,
      }
      const count = Math.max(2, Math.round((area.width * area.height) / RISE.area))
      rises = Array.from({ length: count }, () => makeRise(clock, Math.random(), area))
    },
    frame(c, _now, dt) {
      const s = surface
      if (!s) return
      const step = dt * PACE * (c.speed ?? 1)
      t += step * DRIFT
      clock += step
      baseField(s.grid, t)
      addRises(s.grid, rises, clock, area)
      const on = c.pointer.on && dt > 0
      if (on) {
        pointer.x = c.pointer.x
        pointer.y = c.pointer.y
        if (!gliding) restartPointer(pointer, pointer.x, pointer.y)
        glide(s.grid, pointer, dt / 1000)
      }
      gliding = on
      paint(c, s, dt)
    },
  }
}
