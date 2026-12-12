import { useEffect, useRef } from 'react'

const CELL = 4
const GAP = 0.7
const THICK = 0.038
const INK = 0.06
const FPS = 30
const DRIFT = 0.0006
const LIT = { reach: 130, wobble: [0.07, 0.04], line: 0.45, fill: 0.16, back: 0.005, fade: 600, step: 12 }

const rgb = (ctx: CanvasRenderingContext2D, colour: string) => {
  ctx.fillStyle = colour
  const hex = ctx.fillStyle.slice(1)
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

export function PixelMap() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let w = 0
    let h = 0
    let img: ImageData
    let fixed = new Float32Array(0)
    let dist = new Float32Array(0)
    let heat = new Float32Array(0)
    let cols = new Float32Array(0)
    let rows = new Float32Array(0)
    let ink = [0, 0, 0]
    let red = [0, 0, 0]
    let light = false
    let frame = 0
    let last = 0
    let t = 0
    const pointer = { x: -1e4, y: -1e4, lx: -1e4, ly: -1e4, on: false }

    const layout = () => {
      w = cv.width = Math.ceil(innerWidth / CELL)
      h = cv.height = Math.ceil(innerHeight / CELL)
      img = ctx.createImageData(w, h)
      fixed = new Float32Array(w * h)
      dist = new Float32Array(w * h)
      heat = new Float32Array(w * h)
      cols = new Float32Array(w)
      rows = new Float32Array(h)
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const px = x * CELL
          const py = y * CELL
          fixed[y * w + x] = Math.sin((px + py) * 0.007 + 1.3)
          dist[y * w + x] = Math.hypot(px - 900, py - 300) * 0.012
        }
      }
      const css = getComputedStyle(cv)
      ink = rgb(ctx, css.getPropertyValue('--foreground').trim())
      red = rgb(ctx, css.getPropertyValue('--brand').trim())
      light = document.documentElement.dataset.theme === 'light'
    }

    const wave = () => {
      for (let x = 0; x < w; x++) cols[x] = Math.sin(x * CELL * 0.011 + t)
      for (let y = 0; y < h; y++) rows[y] = Math.sin(y * CELL * 0.014 - t * 0.7)
    }
    const level = (x: number, y: number, i: number) => (cols[x] + rows[y] + fixed[i] + 0.8 * Math.sin(dist[i] - t * 0.5)) * GAP

    const stamp = (cx: number, cy: number) => {
      const r = LIT.reach * (1 + LIT.wobble[0] + LIT.wobble[1])
      const phase = performance.now() / 900
      const x0 = Math.max(0, Math.floor((cx - r) / CELL))
      const x1 = Math.min(w - 1, Math.ceil((cx + r) / CELL))
      const y0 = Math.max(0, Math.floor((cy - r) / CELL))
      const y1 = Math.min(h - 1, Math.ceil((cy + r) / CELL))
      for (let y = y0; y <= y1; y++) {
        const dy = y * CELL - cy
        for (let x = x0; x <= x1; x++) {
          const dx = x * CELL - cx
          const d = Math.sqrt(dx * dx + dy * dy)
          if (d >= r) continue
          const a = Math.atan2(dy, dx)
          const edge = LIT.reach * (1 + LIT.wobble[0] * Math.sin(3 * a + phase) + LIT.wobble[1] * Math.sin(5 * a - phase * 1.3))
          const v = 1 - d / edge
          const i = y * w + x
          if (v > heat[i]) heat[i] = v
        }
      }
    }

    const trail = () => {
      const steps = Math.max(1, Math.ceil(Math.hypot(pointer.x - pointer.lx, pointer.y - pointer.ly) / LIT.step))
      const from = pointer.lx < -1e3 ? { x: pointer.x, y: pointer.y } : { x: pointer.lx, y: pointer.ly }
      for (let k = 1; k <= steps; k++) stamp(from.x + ((pointer.x - from.x) * k) / steps, from.y + ((pointer.y - from.y) * k) / steps)
      pointer.lx = pointer.x
      pointer.ly = pointer.y
    }

    const paint = (dt: number) => {
      const cool = dt / LIT.fade
      const boost = light ? 1.3 : 1
      const data = img.data
      const put = (o: number, c: number[], a: number) => {
        data[o] = c[0]
        data[o + 1] = c[1]
        data[o + 2] = c[2]
        data[o + 3] = 255 * Math.min(1, a * boost)
      }
      for (let y = 0, i = 0; y < h; y++) {
        for (let x = 0; x < w; x++, i++) {
          const o = i * 4
          const v = level(x, y, i)
          const near = heat[i]
          if (v - Math.floor(v) < THICK) put(o, near > 0.05 ? red : ink, INK + near * LIT.line)
          else if (near > 0 && Math.floor(v) % 2 === 0) put(o, red, LIT.fill)
          else if (near > 0) put(o, ink, LIT.back)
          else data[o + 3] = 0
          if (near > 0) heat[i] = Math.max(0, near - cool)
        }
      }
      ctx.putImageData(img, 0, 0)
    }

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (document.hidden || now - last < 1000 / FPS) return
      const dt = Math.min(now - last, 100)
      t += dt * DRIFT
      last = now
      wave()
      if (pointer.on && (pointer.x !== pointer.lx || pointer.y !== pointer.ly)) trail()
      paint(dt)
    }
    const start = () => {
      cancelAnimationFrame(frame)
      pointer.on = false
      heat.fill(0)
      wave()
      if (still.matches) paint(0)
      else {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      }
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || still.matches) return
      if (!pointer.on) pointer.lx = pointer.ly = -1e4
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.on = true
    }
    const leave = () => {
      pointer.on = false
    }
    const redraw = () => {
      layout()
      wave()
      if (still.matches) paint(0)
    }

    layout()
    start()
    const theme = new MutationObserver(redraw)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    addEventListener('resize', redraw)
    addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerleave', leave)
    still.addEventListener('change', start)
    return () => {
      cancelAnimationFrame(frame)
      theme.disconnect()
      removeEventListener('resize', redraw)
      removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', leave)
      still.removeEventListener('change', start)
    }
  }, [])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 size-full [image-rendering:pixelated] print:hidden" />
}
