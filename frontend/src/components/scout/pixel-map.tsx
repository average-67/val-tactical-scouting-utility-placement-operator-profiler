import { useEffect, useRef } from 'react'

const CELL = 4
const GAP = 1.1
const LINE = 0.06
const FPS = 30
const DRIFT = 0.00022
const FILL = { reach: 140, alpha: 0.16, fade: 600, step: 8 }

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
    let band = new Int32Array(0)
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
      band = new Int32Array(w * h)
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
      const r = FILL.reach
      const px = Math.min(w - 1, Math.max(0, Math.floor(cx / CELL)))
      const py = Math.min(h - 1, Math.max(0, Math.floor(cy / CELL)))
      const b = Math.floor(level(px, py, py * w + px))
      const x0 = Math.max(0, Math.floor((cx - r) / CELL))
      const x1 = Math.min(w - 1, Math.ceil((cx + r) / CELL))
      const y0 = Math.max(0, Math.floor((cy - r) / CELL))
      const y1 = Math.min(h - 1, Math.ceil((cy + r) / CELL))
      for (let y = y0; y <= y1; y++) {
        const dy = y * CELL - cy
        for (let x = x0; x <= x1; x++) {
          const dx = x * CELL - cx
          const v = 1 - Math.sqrt(dx * dx + dy * dy) / r
          const i = y * w + x
          if (v <= heat[i] || Math.floor(level(x, y, i)) !== b) continue
          heat[i] = v
          band[i] = b
        }
      }
    }

    const trail = () => {
      const steps = Math.max(1, Math.ceil(Math.hypot(pointer.x - pointer.lx, pointer.y - pointer.ly) / FILL.step))
      const from = pointer.lx < -1e3 ? { x: pointer.x, y: pointer.y } : { x: pointer.lx, y: pointer.ly }
      for (let k = 1; k <= steps; k++) stamp(from.x + ((pointer.x - from.x) * k) / steps, from.y + ((pointer.y - from.y) * k) / steps)
      pointer.lx = pointer.x
      pointer.ly = pointer.y
    }

    const paint = (dt: number) => {
      const cool = dt / FILL.fade
      const base = 255 * LINE * (light ? 1.3 : 1)
      const data = img.data
      for (let y = 0, i = 0; y < h; y++) {
        for (let x = 0; x < w; x++, i++) {
          const o = i * 4
          const v = level(x, y, i)
          if (v - Math.floor(v) < LINE) {
            data[o] = ink[0]
            data[o + 1] = ink[1]
            data[o + 2] = ink[2]
            data[o + 3] = base
          } else if (heat[i] > 0 && Math.floor(v) === band[i]) {
            data[o] = red[0]
            data[o + 1] = red[1]
            data[o + 2] = red[2]
            data[o + 3] = 255 * FILL.alpha
          } else data[o + 3] = 0
          if (heat[i] > 0) heat[i] = Math.max(0, heat[i] - cool)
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
