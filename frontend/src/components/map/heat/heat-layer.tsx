import { stillMotion } from '@/lib/app/motion/motion'
import { useEffect, useRef } from 'react'
import { heatDots } from './heat-dots'
import { HEAT_RAMP } from './heat-legend'

export type HeatPoint = { u: number; v: number; w: number }

function resolve(canvas: HTMLCanvasElement, css: string): [number, number, number] {
  canvas.style.transition = 'none'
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

const SCALE = 0.5
const LEVELS = 3

type Heat = { acc: Float32Array; W: number; H: number }

type Gather = { max: number; radius: number; W: number; H: number }

function gather(pts: HeatPoint[], { max, radius, W, H }: Gather): Heat {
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
  return { acc, W, H }
}

type Tint = { colours: Uint8ClampedArray; line: number[]; contours: boolean; opacity: number }

function tint(data: Uint8ClampedArray, { acc, W, H }: Heat, look: Tint) {
  const { colours, line, contours, opacity } = look
  const level = (i: number) => Math.floor(Math.min(1, acc[i]) ** 0.6 * LEVELS)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      const t = Math.min(1, acc[i]) ** 0.6
      if (t < 0.02) continue
      const c = Math.round(t * 255) * 3
      let alpha = smooth(0.04, 0.5, t) * opacity
      let [R, G, B] = [colours[c], colours[c + 1], colours[c + 2]]
      if (
        contours &&
        t > 0.12 &&
        ((x + 1 < W && level(i) !== level(i + 1)) || (y + 1 < H && level(i) !== level(i + W)))
      ) {
        const k = 0.15
        R += (line[0] - R) * k
        G += (line[1] - G) * k
        B += (line[2] - B) * k
        alpha = Math.min(1, alpha + 0.04)
      }
      const o = i * 4
      data[o] = R
      data[o + 1] = G
      data[o + 2] = B
      data[o + 3] = alpha * 255
    }
}

type Paint = {
  max: number
  radius: number
  ramp: string[]
  contours: boolean
  opacity: number
  detail: number
}

function paint(canvas: HTMLCanvasElement, pts: HeatPoint[], options: Paint) {
  const { max, radius, ramp, contours, opacity, detail } = options
  const box = canvas.parentElement!
  const W = Math.max(1, Math.round(box.clientWidth * SCALE * detail))
  const H = Math.max(1, Math.round(box.clientHeight * SCALE * detail))
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const heat = gather(pts, { max, radius, W, H })
  const colours = lut(canvas, ramp)
  const line = resolve(canvas, 'var(--foreground)')
  const img = ctx.createImageData(W, H)
  tint(img.data, heat, { colours, line, contours, opacity })
  ctx.putImageData(img, 0, 0)
  const value = (u: number, v: number) =>
    Math.min(1, heat.acc[Math.floor(v * H) * W + Math.floor(u * W)]) ** 0.6
  heatDots(canvas, { value, colours }, detail)
}

type HeatLayerProps = {
  points: HeatPoint[]
  max: number
  radius?: number
  ramp?: string[]
  contours?: boolean
  opacity?: number
  detail?: number
  className?: string
}

export function HeatLayer({
  points,
  max,
  radius = 0.08,
  ramp = HEAT_RAMP,
  contours = true,
  opacity = 0.85,
  detail = 1,
  className,
}: HeatLayerProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const draw = useRef<() => void>(() => {})
  const shown = useRef<HeatPoint[] | null>(null)
  const rampKey = ramp.join('|')
  useEffect(() => {
    draw.current = () =>
      ref.current &&
      ref.current.parentElement &&
      paint(ref.current, points, {
        max: Math.max(max, 1e-9),
        radius,
        ramp: rampKey.split('|'),
        contours,
        opacity,
        detail: Math.min(3, detail),
      })
    draw.current()
    const fresh = shown.current !== points
    shown.current = points
    if (fresh && !stillMotion())
      ref.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], {
        duration: 240,
        easing: 'ease-out',
      })
  }, [points, max, radius, rampKey, contours, opacity, detail])
  useEffect(() => {
    const el = ref.current?.parentElement
    if (!el) return
    const redraw = () => draw.current()
    const ro = new ResizeObserver(redraw)
    ro.observe(el)
    const mo = new MutationObserver(redraw)
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-game', 'data-palette', 'data-contrast', 'class'],
    })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [])
  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`pointer-events-none absolute inset-0 size-full ${className ?? ''}`}
    />
  )
}
