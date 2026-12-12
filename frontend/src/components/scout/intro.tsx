import { useIsFetching } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'

// One brand moment per browser session, on the first load only: a full-screen pixel field with the game map assembling in the middle,
// the stripe running while the first data loads; then the cover lifts. Any click or key skips.
const KEY = 'intro-seen'
const MIN = 900 // ms on screen at least, so the moment reads
const MAX = 2600 // never hold the data back longer than this
const OUT = 520
const CELL = 14
const play = (() => {
  try {
    if (sessionStorage.getItem(KEY) || matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    sessionStorage.setItem(KEY, '1')
    return true
  } catch {
    return false
  }
})()

type Px = { x: number; y: number; map: boolean; d: number; tw: number }

/** Every grid cell of the screen; cells on the map image are marked and assemble from the centre outwards. */
function field(W: number, H: number, img: HTMLImageElement): Px[] {
  const side = Math.round(Math.min(W, H) * 0.86)
  const left = Math.round((W - side) / 2)
  const top = Math.round((H - side) / 2)
  const probe = document.createElement('canvas')
  probe.width = probe.height = side
  const pc = probe.getContext('2d', { willReadFrequently: true })!
  pc.drawImage(img, 0, 0, side, side)
  const alpha = pc.getImageData(0, 0, side, side).data
  const reach = Math.hypot(W, H) / 2
  const out: Px[] = []
  for (let y = 0; y < H; y += CELL) {
    for (let x = 0; x < W; x += CELL) {
      const mx = x + 6 - left
      const my = y + 6 - top
      const map = mx >= 0 && my >= 0 && mx < side && my < side && alpha[(my * side + mx) * 4 + 3] > 128
      const r = Math.hypot(x - W / 2, y - H / 2) / reach
      out.push({ x, y, map, d: r * 620 + Math.random() * 220, tw: Math.random() * Math.PI * 2 })
    }
  }
  return out
}

export function Intro({ name, logo, onDone }: { name: string; logo: string; onDone?: () => void }) {
  const [phase, setPhase] = useState<'in' | 'out' | 'done'>(play ? 'in' : 'done')
  const [minDone, setMinDone] = useState(false)
  const fetching = useIsFetching()
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (phase !== 'in') return
    const min = setTimeout(() => setMinDone(true), MIN)
    const max = setTimeout(() => setPhase('out'), MAX)
    const skip = () => setPhase('out')
    addEventListener('keydown', skip)
    return () => {
      clearTimeout(min)
      clearTimeout(max)
      removeEventListener('keydown', skip)
    }
  }, [phase])

  // lift as soon as the first data is in (and the moment has had its minimum time)
  useEffect(() => {
    if (phase === 'in' && minDone && fetching === 0) setPhase('out')
  }, [phase, minDone, fetching])

  useEffect(() => {
    if (phase === 'done') onDone?.()
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== 'out') return
    const end = setTimeout(() => setPhase('done'), OUT)
    return () => clearTimeout(end)
  }, [phase])

  useEffect(() => {
    const cv = canvas.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx || !play) return
    const { innerWidth: W, innerHeight: H } = window
    cv.width = W
    cv.height = H
    const css = getComputedStyle(cv)
    const brand = css.getPropertyValue('--brand').trim()
    const ink = css.getPropertyValue('--muted-foreground').trim()
    let frame = 0
    let cells: Px[] = []
    const t0 = performance.now()
    const draw = (now: number) => {
      const t = now - t0
      const scan = ((t / 1400) % 1) * (H + 200) - 100 // a soft band sweeping down while loading
      ctx.clearRect(0, 0, W, H)
      for (const c of cells) {
        const a = Math.min(1, (t - c.d) / 180)
        if (a <= 0) continue
        const near = Math.max(0, 1 - Math.abs(c.y - scan) / 90)
        const tw = 0.5 + 0.5 * Math.sin(t / 420 + c.tw)
        if (c.map) {
          ctx.fillStyle = brand
          ctx.globalAlpha = a * (0.34 + 0.06 * tw + 0.3 * near)
        } else {
          ctx.fillStyle = ink
          ctx.globalAlpha = a * (0.025 + 0.04 * near + (tw > 0.99 ? 0.1 : 0))
        }
        ctx.fillRect(c.x, c.y, 12, 12)
      }
      frame = requestAnimationFrame(draw)
    }
    const img = new Image()
    img.onload = () => {
      cells = field(W, H, img)
      frame = requestAnimationFrame(draw)
    }
    img.src = '/bg-map.png'
    return () => cancelAnimationFrame(frame)
  }, [])

  if (phase === 'done') return null
  return (
    <div aria-hidden data-phase={phase} className="intro no-print" onClick={() => setPhase('out')}>
      <canvas ref={canvas} className="intro-map" />
      <div className="intro-mark">
        <div className="intro-logo">
          <img src={`/logo-${logo}.png`} alt="" className="logo-dark h-20" />
          <img src={`/logo-${logo}-light.png`} alt="" className="logo-light h-20" />
        </div>
        <span className="intro-name">{name}</span>
        <span className="intro-bar" data-done={phase === 'out' || undefined} />
      </div>
    </div>
  )
}
