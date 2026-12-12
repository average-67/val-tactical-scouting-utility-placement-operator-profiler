import { useEffect, useRef } from 'react'

const CELL = 4
const GAP = 1.1
const LINE = 0.06
const FPS = 30
const DRIFT = 0.00022
const BULGE = { amp: 0.7, reach: 110 }
const RIPPLE = { amp: 0.9, speed: 0.2, width: 34, life: 1400, every: 36, max: 8 }
const LIT = { reach: 220, alpha: 0.16 }

type Ripple = { x: number; y: number; born: number }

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
    let field = new Float32Array(0)
    let ink = [0, 0, 0]
    let light = false
    let frame = 0
    let last = 0
    let t = 0
    const pointer = { x: -1e4, y: -1e4, sx: -1e4, sy: -1e4, lx: -1e4, ly: -1e4 }
    const ripples: Ripple[] = []

    const layout = () => {
      w = cv.width = Math.ceil(innerWidth / CELL)
      h = cv.height = Math.ceil(innerHeight / CELL)
      img = ctx.createImageData(w, h)
      fixed = new Float32Array(w * h)
      dist = new Float32Array(w * h)
      field = new Float32Array(w * h)
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const px = x * CELL
          const py = y * CELL
          fixed[y * w + x] = Math.sin((px + py) * 0.007 + 1.3)
          dist[y * w + x] = Math.hypot(px - 900, py - 300) * 0.012
        }
      }
      ctx.fillStyle = getComputedStyle(cv).getPropertyValue('--foreground').trim()
      const hex = ctx.fillStyle.slice(1)
      ink = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
      light = document.documentElement.dataset.theme === 'light'
    }

    const paint = (now: number) => {
      const cols = new Float32Array(w)
      const rows = new Float32Array(h)
      for (let x = 0; x < w; x++) cols[x] = Math.sin(x * CELL * 0.011 + t)
      for (let y = 0; y < h; y++) rows[y] = Math.sin(y * CELL * 0.014 - t * 0.7)
      for (let y = 0, i = 0; y < h; y++) {
        for (let x = 0; x < w; x++, i++) field[i] = cols[x] + rows[y] + fixed[i] + 0.8 * Math.sin(dist[i] - t * 0.5)
      }
      const bump = (cx: number, cy: number, reach: number, at: (d: number) => number) => {
        const x0 = Math.max(0, Math.floor((cx - reach) / CELL))
        const x1 = Math.min(w - 1, Math.ceil((cx + reach) / CELL))
        const y0 = Math.max(0, Math.floor((cy - reach) / CELL))
        const y1 = Math.min(h - 1, Math.ceil((cy + reach) / CELL))
        for (let y = y0; y <= y1; y++) {
          const dy = y * CELL - cy
          for (let x = x0; x <= x1; x++) {
            const dx = x * CELL - cx
            field[y * w + x] += at(Math.sqrt(dx * dx + dy * dy))
          }
        }
      }
      if (pointer.sx > -1e3) bump(pointer.sx, pointer.sy, BULGE.reach * 2, (d) => BULGE.amp * Math.exp(-((d / BULGE.reach) ** 2)))
      for (let k = ripples.length - 1; k >= 0; k--) {
        const age = now - ripples[k].born
        if (age > RIPPLE.life) {
          ripples.splice(k, 1)
          continue
        }
        const ring = age * RIPPLE.speed
        const fade = RIPPLE.amp * (1 - age / RIPPLE.life) ** 2
        bump(ripples[k].x, ripples[k].y, ring + RIPPLE.width * 2, (d) => fade * Math.exp(-(((d - ring) / RIPPLE.width) ** 2)))
      }
      const data = img.data
      data.fill(0)
      const base = LINE * (light ? 1.3 : 1)
      for (let y = 0, i = 0; y < h; y++) {
        for (let x = 0; x < w; x++, i++) {
          const v = field[i] * GAP
          if (v - Math.floor(v) >= LINE) continue
          const dx = x * CELL - pointer.sx
          const dy = y * CELL - pointer.sy
          const d = Math.sqrt(dx * dx + dy * dy)
          const near = d < LIT.reach ? (1 - d / LIT.reach) ** 2 : 0
          const o = i * 4
          data[o] = ink[0]
          data[o + 1] = ink[1]
          data[o + 2] = ink[2]
          data[o + 3] = 255 * Math.min(1, base + LIT.alpha * near)
        }
      }
      ctx.putImageData(img, 0, 0)
    }

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (document.hidden || now - last < 1000 / FPS) return
      t += Math.min(now - last, 100) * DRIFT
      last = now
      pointer.sx += (pointer.x - pointer.sx) * 0.2
      pointer.sy += (pointer.y - pointer.sy) * 0.2
      paint(now)
    }
    const start = () => {
      cancelAnimationFrame(frame)
      pointer.x = pointer.y = pointer.sx = pointer.sy = -1e4
      ripples.length = 0
      if (still.matches) paint(0)
      else {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      }
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || still.matches) return
      if (pointer.sx < -1e3) {
        pointer.sx = e.clientX
        pointer.sy = e.clientY
      }
      pointer.x = e.clientX
      pointer.y = e.clientY
      if (Math.hypot(e.clientX - pointer.lx, e.clientY - pointer.ly) < RIPPLE.every) return
      pointer.lx = e.clientX
      pointer.ly = e.clientY
      ripples.push({ x: e.clientX, y: e.clientY, born: performance.now() })
      if (ripples.length > RIPPLE.max) ripples.shift()
    }
    const leave = () => {
      pointer.x = pointer.y = pointer.sx = pointer.sy = -1e4
    }
    const redraw = () => {
      layout()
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
