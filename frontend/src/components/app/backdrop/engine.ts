import { grown } from '@/lib/app/grow'
import { stillMotion } from '@/lib/app/motion/motion'
import type { Scene, SceneContext } from './scene'

const FPS = 30
const IDLE_FPS = 15
const WAKE = 2000
const MAX_PIXELS = 2.5e6
const MAX_DPR = 1.5
const MAX_AREA = 3.7e6

const rgb = (ctx: CanvasRenderingContext2D, colour: string) => {
  ctx.fillStyle = colour
  const hex = ctx.fillStyle.slice(1)
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

type EngineTheme = {
  light: () => boolean
  subscribe: (onChange: () => void) => () => void
  motion?: () => boolean
  speed?: () => number
}

export function createEngine(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  theme: EngineTheme,
) {
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const c: SceneContext = {
    ctx,
    canvas,
    width: 0,
    height: 0,
    dpr: 1,
    colours: { ink: [0, 0, 0], brand: [0, 0, 0] },
    light: false,
    pointer: { x: -1e4, y: -1e4, on: false },
    clicks: [],
  }
  let scene: Scene | undefined
  let frame = 0
  let last = 0
  let moved = -Infinity
  let screen = [0, 0]

  const physical = () => [innerWidth * devicePixelRatio, innerHeight * devicePixelRatio]
  const measure = () => {
    screen = physical()
    const scale = Math.min(1 / grown(), Math.sqrt(MAX_AREA / Math.max(1, innerWidth * innerHeight)))
    c.width = Math.round(innerWidth * scale)
    c.height = Math.round(innerHeight * scale)
    c.dpr = Math.max(
      0.5,
      Math.min(
        (devicePixelRatio || 1) / scale,
        MAX_DPR,
        Math.sqrt(MAX_PIXELS / Math.max(1, c.width * c.height)),
      ),
    )
    canvas.width = Math.round(c.width * c.dpr)
    canvas.height = Math.round(c.height * c.dpr)
    const css = getComputedStyle(canvas)
    c.colours = {
      ink: rgb(ctx, css.getPropertyValue('--foreground').trim()),
      brand: rgb(ctx, css.getPropertyValue('--brand').trim()),
    }
    c.light = theme.light()
    scene?.layout(c)
  }
  const draw = () => scene?.frame(c, performance.now(), 0)
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    const fps = now - moved < WAKE ? FPS : IDLE_FPS
    if (document.hidden || now - last < 1000 / fps) return
    c.speed = theme.speed?.() ?? 1
    if (now - moved >= WAKE) c.pointer.on = false
    const dt = Math.min(now - last, 250)
    last = now
    scene?.frame(c, now, dt)
  }
  const moving = () => !stillMotion() && (theme.motion?.() ?? true)
  const loop = () => {
    if (frame || !moving() || document.hidden) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
  }
  const start = () => {
    stop()
    c.pointer.on = false
    measure()
    draw()
    loop()
  }
  const redraw = () => {
    measure()
    draw()
  }
  const resize = () => {
    const [w, h] = physical()
    if (Math.abs(w - screen[0]) > 2 || Math.abs(h - screen[1]) > 2) redraw()
  }
  const refresh = () => {
    if (!moving()) {
      stop()
      c.pointer.on = false
    }
    redraw()
    loop()
  }
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || !moving()) return
    c.pointer.x = (e.clientX * c.width) / innerWidth
    c.pointer.y = (e.clientY * c.height) / innerHeight
    c.pointer.on = true
    moved = performance.now()
    loop()
  }
  const click = (e: PointerEvent) => {
    if (!moving()) return
    c.clicks.push({
      x: (e.clientX * c.width) / innerWidth,
      y: (e.clientY * c.height) / innerHeight,
    })
    moved = performance.now()
    loop()
  }
  const visibility = () => (document.hidden ? stop() : loop())
  const leave = () => {
    c.pointer.on = false
  }

  const unsubscribe = theme.subscribe(refresh)
  addEventListener('resize', resize)
  addEventListener('pointermove', move, { passive: true })
  addEventListener('pointerdown', click, { passive: true })
  document.addEventListener('pointerleave', leave)
  document.addEventListener('visibilitychange', visibility)
  still.addEventListener('change', start)

  return {
    setScene(next: Scene) {
      scene?.dispose?.()
      scene = next
      measure()
      draw()
      loop()
    },
    destroy() {
      stop()
      unsubscribe()
      removeEventListener('resize', resize)
      removeEventListener('pointermove', move)
      removeEventListener('pointerdown', click)
      document.removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', visibility)
      still.removeEventListener('change', start)
      scene?.dispose?.()
    },
  }
}
