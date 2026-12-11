import { useEffect, useRef } from 'react'

// App background: the game's map in 14px pixels, large enough that only fragments show between the panels, in the game colour.
// A few cells breathe slowly (8 frames a second, nothing moves); static under reduced motion; stops while the tab is hidden.
const CELL = 14
const BASE = 0.055
const FPS = 8

type Cell = { x: number; y: number; ph: number; sp: number; live: boolean }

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
      out.push({ x, y, ph: Math.random() * Math.PI * 2, sp: 0.4 + Math.random() * 0.8, live: Math.random() < 0.06 })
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
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let list: Cell[] = []
    let colour = ''
    let timer = 0
    let img: HTMLImageElement | undefined

    const paint = (t: number) => {
      ctx.clearRect(0, 0, cv.width, cv.height)
      ctx.fillStyle = colour
      for (const c of list) {
        ctx.globalAlpha = c.live && !still ? BASE + 0.07 * (0.5 + 0.5 * Math.sin(t * c.sp + c.ph)) : BASE
        ctx.fillRect(c.x, c.y, 12, 12)
      }
    }
    const layout = () => {
      if (!img) return
      cv.width = innerWidth
      cv.height = innerHeight
      colour = getComputedStyle(cv).getPropertyValue('--brand').trim()
      list = cells(innerWidth, innerHeight, img)
      paint(performance.now() / 1000)
    }
    const loop = () => {
      if (!document.hidden) paint(performance.now() / 1000)
    }

    img = new Image()
    img.onload = () => {
      layout()
      if (!still) timer = window.setInterval(loop, 1000 / FPS)
    }
    img.src = '/bg-map.png'
    const theme = new MutationObserver(layout)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    addEventListener('resize', layout)
    return () => {
      clearInterval(timer)
      theme.disconnect()
      removeEventListener('resize', layout)
    }
  }, [])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 print:hidden" />
}
