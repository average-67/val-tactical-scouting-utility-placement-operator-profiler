import type { Scene, SceneContext } from '@/components/app/backdrop/scene'
import { DRIFT, LIT, PACE, RING, RISE } from './contour-const'
import {
  type Area,
  type Ring,
  type Rise,
  addRises,
  baseField,
  coolHeat,
  lightRing,
  makeGrid,
  makeRise,
} from './contour-field'
import { type Glyphs, type Surface, pixels } from './contour-paint'
import { glide, newPointer, restartPointer } from './contour-pointer'

export function contour(glyphs?: Glyphs): Scene {
  let area: Area = { width: 0, height: 0 }
  let surface: Surface | undefined
  let rises: Rise[] = []
  let t = 0
  let clock = 0
  let gliding = false
  let rings: Ring[] = []
  const pointer = newPointer()

  const paint = (c: SceneContext, s: Surface, dt: number) => {
    const boost = c.light ? 1.3 : 1
    c.ctx.clearRect(0, 0, c.canvas.width, c.canvas.height)
    pixels(c, s, boost)
    coolHeat(s.grid, dt / LIT.fade)
  }

  return {
    layout(c) {
      const widened = c.width !== area.width
      area = { width: c.width, height: c.height }
      surface = {
        grid: makeGrid(area),
        dpr: c.dpr,
        ink: c.colours.ink,
        brand: c.colours.brand,
        glyphs,
      }
      if (!widened) return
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
      rings = [...rings, ...c.clicks.splice(0).map((at) => ({ ...at, far: 0 }))]
        .map((r) => ({ ...r, far: r.far + dt * RING.pace }))
        .filter((r) => r.far < RING.reach)
      for (const r of rings) lightRing(s.grid, r)
      paint(c, s, dt)
    },
  }
}
