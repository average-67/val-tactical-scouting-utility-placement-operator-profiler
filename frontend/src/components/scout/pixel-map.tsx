import { useEffect, useRef } from 'react'
import { SNOW } from './pixel-field'

// App background: the game's map in 14px pixels, large enough that only fragments show between the panels, in the game colour.
// Low motion: a slow light drifts across the map, the pixels under the pointer glow and pixel snow falls slowly; all still under reduced motion.
const CELL = 14
const BASE = 0.05
const DRIFT = 0.035 // extra alpha at the crest of the drifting light
const GLOW = 0.16 // extra alpha right under the pointer
const REACH = 140 // pointer glow radius in px
const FPS = 30

type Cell = { x: number; y: number; glow: number }
type Flake = { x: number; y: number; size: number; a: number; speed: number; sway: number }

const flakes = (W: number, H: number): Flake[] =>
  SNOW ? Array.from({ length: Math.round((W * H) / 26000) }, () => ({ x: Math.random() * W, y: Math.random() * H, size: 3 + ((Math.random() * 3) | 0), a: 0.2 + Math.random() * 0.35, speed: 6 + Math.random() * 14, sway: Math.random() * 6.28 })) : []

function cells(W: number, H: number, img: HTMLImageElement): Cell[] {
  const side = Math.round(Math.max(W, H) * 1.15)
  const left = Math.round((W - side) / 2)
  const top = Math.round((H - side) / 2)
  const probe = document.createElement('canvas')
  probe.width = probe.height = 256
  const pc = probe.getContext('2d', { willReadFrequently: true })!
  pc.drawImage(img, 0, 0, 256, 256)
  const alpha = pc.getImageData(0, 0, 256, 256).data
  const out: Cell[] = []
  for (let y = 0; y < H; y += CELL) {
    for (let x = 0; x < W; x += CELL) {
      const u = Math.floor(((x + 6 - left) / side) * 256)
      const v = Math.floor(((y + 6 - top) / side) * 256)
      if (u < 0 || v < 0 || u >= 256 || v >= 256 || alpha[(v * 256 + u) * 4 + 3] < 128) continue
      out.push({ x, y, glow: 0 })
    }
  }
  return out
}

export function PixelMap() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let list: Cell[] = []
    let snow: Flake[] = []
    let colour = ''
    let flake = ''
    let img: HTMLImageElement | undefined
    let frame = 0
    let last = 0
    const pointer = { x: -1e4, y: -1e4 }

    const paint = (t: number) => {
      ctx.clearRect(0, 0, cv.width, cv.height)
      ctx.fillStyle = colour
      const moving = !still.matches
      for (const c of list) {
        let a = BASE
        if (moving) {
          // a wide diagonal band of light, one pass every ~14 s
          a += DRIFT * Math.max(0, Math.sin((c.x + c.y) / 420 - t / 2200)) ** 3
          const d = Math.hypot(c.x + 6 - pointer.x, c.y + 6 - pointer.y)
          const target = d < REACH ? GLOW * (1 - d / REACH) ** 2 : 0
          c.glow += (target - c.glow) * 0.15 // ease in and out
          a += c.glow
        }
        ctx.globalAlpha = a
        ctx.fillRect(c.x, c.y, 12, 12)
      }
      ctx.fillStyle = flake
      for (const f of snow) {
        if (moving) {
          f.y += f.speed / FPS
          f.x += Math.sin(t / 1800 + f.sway) * 0.15
          if (f.y > cv.height) {
            f.y = -f.size
            f.x = Math.random() * cv.width
          }
        }
        ctx.globalAlpha = f.a
        // snap to whole pixels so flakes stay crisp squares
        ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size)
      }
    }
    const tick = (t: number) => {
      frame = requestAnimationFrame(tick)
      if (document.hidden || t - last < 1000 / FPS) return
      last = t
      paint(t)
    }
    const layout = () => {
      if (!img) return
      cv.width = innerWidth
      cv.height = innerHeight
      const css = getComputedStyle(cv)
      colour = css.getPropertyValue('--brand').trim()
      flake = css.getPropertyValue('--snow').trim()
      list = cells(innerWidth, innerHeight, img)
      snow = flakes(innerWidth, innerHeight)
      paint(performance.now())
    }
    const start = () => {
      cancelAnimationFrame(frame)
      if (!still.matches) frame = requestAnimationFrame(tick)
      else paint(0)
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      pointer.x = e.clientX
      pointer.y = e.clientY
    }
    const leave = () => {
      pointer.x = pointer.y = -1e4
    }
    img = new Image()
    img.onload = () => {
      layout()
      start()
    }
    img.src = '/bg-map.png'
    const theme = new MutationObserver(layout)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    addEventListener('resize', layout)
    addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerleave', leave)
    still.addEventListener('change', start)
    return () => {
      cancelAnimationFrame(frame)
      theme.disconnect()
      removeEventListener('resize', layout)
      removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', leave)
      still.removeEventListener('change', start)
    }
  }, [])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 print:hidden" />
}
