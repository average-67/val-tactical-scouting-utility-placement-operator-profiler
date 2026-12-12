import type { Scene, SceneContext } from './scene'

const FPS = 30

const rgb = (ctx: CanvasRenderingContext2D, colour: string) => {
  ctx.fillStyle = colour
  const hex = ctx.fillStyle.slice(1)
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

export type EngineTheme = { light: () => boolean; subscribe: (onChange: () => void) => () => void }

export function createEngine(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, theme: EngineTheme) {
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const c: SceneContext = { ctx, canvas, width: 0, height: 0, dpr: 1, colours: { ink: [0, 0, 0], brand: [0, 0, 0] }, light: false, pointer: { x: -1e4, y: -1e4, on: false } }
  let scene: Scene | undefined
  let frame = 0
  let last = 0

  const measure = () => {
    c.dpr = devicePixelRatio || 1
    c.width = innerWidth
    c.height = innerHeight
    canvas.width = Math.round(innerWidth * c.dpr)
    canvas.height = Math.round(innerHeight * c.dpr)
    const css = getComputedStyle(canvas)
    c.colours = { ink: rgb(ctx, css.getPropertyValue('--foreground').trim()), brand: rgb(ctx, css.getPropertyValue('--brand').trim()) }
    c.light = theme.light()
    scene?.layout(c)
  }
  const draw = () => scene?.frame(c, performance.now(), 0)
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    if (document.hidden || now - last < 1000 / FPS) return
    const dt = Math.min(now - last, 100)
    last = now
    scene?.frame(c, now, dt)
  }
  const loop = () => {
    if (frame || still.matches) return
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
    if (still.matches) draw()
  }
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || still.matches) return
    c.pointer.x = e.clientX
    c.pointer.y = e.clientY
    c.pointer.on = true
  }
  const leave = () => {
    c.pointer.on = false
  }

  const unsubscribe = theme.subscribe(redraw)
  addEventListener('resize', redraw)
  addEventListener('pointermove', move, { passive: true })
  document.addEventListener('pointerleave', leave)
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
      removeEventListener('resize', redraw)
      removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', leave)
      still.removeEventListener('change', start)
      scene?.dispose?.()
    },
  }
}
