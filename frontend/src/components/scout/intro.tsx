import { useEffect, useRef, useState } from 'react'
import { holdReveals } from './reveal'

// One brand moment per browser session, on the first load only: the game map assembles from pixels behind the logo, then the cover lifts. 1.3 s, any click or key skips.
const KEY = 'intro-seen'
const LIFT = 800
const END = 1300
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
if (play) holdReveals(performance.now() + LIFT)

export function Intro({ name, logo }: { name: string; logo: string }) {
  const [phase, setPhase] = useState<'in' | 'out' | 'done'>(play ? 'in' : 'done')
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (phase !== 'in') return
    const lift = setTimeout(() => setPhase('out'), LIFT)
    const skip = () => setPhase('out')
    addEventListener('keydown', skip)
    return () => {
      clearTimeout(lift)
      removeEventListener('keydown', skip)
    }
  }, [phase])

  useEffect(() => {
    if (phase === 'out') {
      holdReveals(0)
      const end = setTimeout(() => setPhase('done'), END - LIFT)
      return () => clearTimeout(end)
    }
  }, [phase])

  useEffect(() => {
    const cv = canvas.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const { innerWidth: W, innerHeight: H } = window
    cv.width = W
    cv.height = H
    const brand = getComputedStyle(cv).getPropertyValue('--brand').trim()
    const side = Math.min(H * 0.92, 900)
    const left = Math.round(W * 1.08 - side)
    const top = Math.round((H - side) / 2)
    let frame = 0
    const img = new Image()
    img.onload = () => {
      // sample the map's alpha at the page background's own 14px grid
      const probe = document.createElement('canvas')
      probe.width = probe.height = Math.round(side)
      const pc = probe.getContext('2d', { willReadFrequently: true })!
      pc.drawImage(img, 0, 0, probe.width, probe.height)
      const px = pc.getImageData(0, 0, probe.width, probe.height).data
      const cells: { x: number; y: number; d: number }[] = []
      for (let y = 0; y < H; y += CELL) {
        for (let x = 0; x < W; x += CELL) {
          const mx = x + 6 - left
          const my = y + 6 - top
          if (mx < 0 || my < 0 || mx >= probe.width || my >= probe.height) continue
          if (px[(my * probe.width + mx) * 4 + 3] > 128) cells.push({ x, y, d: (0.6 * Math.random() + 0.4 * (x / W)) * 560 })
        }
      }
      const t0 = performance.now()
      const draw = (now: number) => {
        const t = now - t0
        ctx.clearRect(0, 0, W, H)
        ctx.fillStyle = brand
        for (const c of cells) {
          const a = Math.min(1, (t - c.d) / 140)
          if (a <= 0) continue
          ctx.globalAlpha = a * 0.32
          ctx.fillRect(c.x, c.y, 12, 12)
        }
        if (t < 760) frame = requestAnimationFrame(draw)
      }
      frame = requestAnimationFrame(draw)
    }
    img.src = '/bg-map.png'
    return () => cancelAnimationFrame(frame)
  }, [])

  if (phase === 'done') return null
  return (
    <div
      aria-hidden
      data-phase={phase}
      className="intro no-print"
      onClick={() => setPhase('out')}
    >
      <canvas ref={canvas} className="intro-map" />
      <div className="intro-mark">
        <img src={`/logo-${logo}.png`} alt="" className="logo-dark h-16" />
        <img src={`/logo-${logo}-light.png`} alt="" className="logo-light h-16" />
        <span className="intro-name">{name}</span>
        <span className="intro-bar" />
      </div>
    </div>
  )
}
