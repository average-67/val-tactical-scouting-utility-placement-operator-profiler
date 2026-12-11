import { useEffect, useRef } from 'react'

/** One weighted spot on a map, u across and v down in 0..1. */
export type HeatPoint = { u: number; v: number; w: number }

/** Dark to bright: pale at the edge of a hot area, game colour in the middle, near-foreground at the peak. */
export const HEAT_RAMP = ['var(--chart-3)', 'var(--chart-1)', 'color-mix(in oklab, var(--brand-2) 30%, var(--chart-1))', 'color-mix(in oklab, var(--foreground) 40%, var(--chart-1))']

/** Nearest point to (u, v) within `within` (same 0..1 units), for hover and click on a smooth layer. */
export function nearestPoint<T extends { u: number; v: number }>(pts: T[], u: number, v: number, within: number): T | undefined {
  let best: T | undefined
  let bd = within * within
  for (const p of pts) {
    const d = (p.u - u) ** 2 + (p.v - v) ** 2
    if (d <= bd) {
      bd = d
      best = p
    }
  }
  return best
}

/** The u, v of a pointer event inside `el`. */
export function frameUV(e: { clientX: number; clientY: number }, el: HTMLElement) {
  const r = el.getBoundingClientRect()
  return { u: (e.clientX - r.left) / r.width, v: (e.clientY - r.top) / r.height }
}

/** Any CSS colour (including var() and color-mix()) to rgb, by letting the canvas element resolve it. */
function resolve(canvas: HTMLCanvasElement, css: string): [number, number, number] {
  canvas.style.color = css
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.fillStyle = getComputedStyle(canvas).color
  x.fillRect(0, 0, 1, 1)
  const d = x.getImageData(0, 0, 1, 1).data
  return [d[0], d[1], d[2]]
}

function lut(canvas: HTMLCanvasElement, ramp: string[]) {
  const stops = ramp.map((c) => resolve(canvas, c))
  const out = new Uint8ClampedArray(256 * 3)
  for (let i = 0; i < 256; i++) {
    const f = (i / 255) * (stops.length - 1)
    const a = Math.min(stops.length - 2, Math.floor(f))
    const k = f - a
    for (let j = 0; j < 3; j++) out[i * 3 + j] = stops[a][j] * (1 - k) + stops[a + 1][j] * k
  }
  return out
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const SCALE = 0.5 // the field is computed at half size and smoothed up by the browser: blobs stay smooth, cost stays low
const LEVELS = 3

function paint(canvas: HTMLCanvasElement, pts: HeatPoint[], max: number, radius: number, ramp: string[], contours: boolean, opacity: number, detail: number) {
  const box = canvas.parentElement!
  const W = Math.max(1, Math.round(box.clientWidth * SCALE * detail))
  const H = Math.max(1, Math.round(box.clientHeight * SCALE * detail))
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const acc = new Float32Array(W * H)
  const r = radius * W
  for (const p of pts) {
    const a = p.w / max
    if (a <= 0) continue
    const cx = p.u * W
    const cy = p.v * H
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++)
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++) {
        const d = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r)
        if (d < 1) acc[y * W + x] += a * (1 - d) * (1 - d)
      }
  }
  const colours = lut(canvas, ramp)
  const line = resolve(canvas, 'var(--foreground)')
  const img = ctx.createImageData(W, H)
  const level = (i: number) => Math.floor(Math.min(1, acc[i]) ** 0.6 * LEVELS)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      const t = Math.min(1, acc[i]) ** 0.6
      if (t < 0.02) continue
      const c = Math.round(t * 255) * 3
      let alpha = smooth(0.04, 0.5, t) * opacity
      let [R, G, B] = [colours[c], colours[c + 1], colours[c + 2]]
      if (contours && t > 0.12 && ((x + 1 < W && level(i) !== level(i + 1)) || (y + 1 < H && level(i) !== level(i + W)))) {
        const k = 0.15
        R += (line[0] - R) * k
        G += (line[1] - G) * k
        B += (line[2] - B) * k
        alpha = Math.min(1, alpha + 0.04)
      }
      const o = i * 4
      img.data[o] = R
      img.data[o + 1] = G
      img.data[o + 2] = B
      img.data[o + 3] = alpha * 255
    }
  ctx.putImageData(img, 0, 0)
}

/**
 * Smooth density layer: every point is a soft blob weighted by `w / max`, blobs add up, the sum runs through a colour ramp.
 * Pass the same `max` to maps that are compared. `radius` is a fraction of the map width. Fills its positioned parent and
 * ignores the pointer; use `nearestPoint` on the parent for hover. One short fade when the points change, nothing loops.
 */
export function HeatLayer({ points, max, radius = 0.08, ramp = HEAT_RAMP, contours = true, opacity = 0.85, detail = 1, className }: { points: HeatPoint[]; max: number; radius?: number; ramp?: string[]; contours?: boolean; opacity?: number; /** Zoom the layer is shown at: the field is painted this much finer so it stays crisp (capped at 3). */ detail?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const draw = useRef<() => void>(() => {})
  const shown = useRef<HeatPoint[] | null>(null)
  const rampKey = ramp.join('|')
  useEffect(() => {
    draw.current = () => ref.current && ref.current.parentElement && paint(ref.current, points, Math.max(max, 1e-9), radius, ramp, contours, opacity, Math.min(3, detail))
    draw.current()
    const fresh = shown.current !== points
    shown.current = points
    if (fresh && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) ref.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' })
  }, [points, max, radius, rampKey, contours, opacity, detail])
  useEffect(() => {
    const el = ref.current?.parentElement
    if (!el) return
    const redraw = () => draw.current()
    const ro = new ResizeObserver(redraw)
    ro.observe(el)
    const mo = new MutationObserver(redraw) // theme switch changes the tokens
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-game', 'class'] })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [])
  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 size-full ${className ?? ''}`} />
}

/** Gradient bar with the same ramp, "fewer" to "more" and the largest value in words. */
export function HeatLegend({ max, unit, ramp = HEAT_RAMP }: { max: string; unit: string; ramp?: string[] }) {
  const stops = ramp.map((c, i) => `color-mix(in oklab, ${c} ${i === 0 ? 55 : 100}%, transparent) ${(100 * i) / (ramp.length - 1)}%`).join(', ')
  return (
    <div className="flex items-center gap-3 text-label text-muted-foreground">
      <span>fewer</span>
      <span aria-hidden className="h-2 w-44 rounded-full bg-track" style={{ backgroundImage: `linear-gradient(90deg, ${stops})` }} />
      <span>
        more: up to {max} {unit}
      </span>
    </div>
  )
}
