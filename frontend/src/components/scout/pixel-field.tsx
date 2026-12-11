import { useEffect, useRef, useState } from 'react'

const CELL = 8

// Pixel snow from 1 December to 7 January; the rest of the year the squares twinkle.
const now = new Date()
export const SNOW = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 7)

/** Twinkling pixel squares in the game's colours, drawn behind a band (header, page head). */
export function PixelField({ density = 0.035, fade = true }: { density?: number; fade?: boolean }) {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme)
  useEffect(() => {
    const mo = new MutationObserver(() => setTheme(document.documentElement.dataset.theme))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => mo.disconnect()
  }, [])
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const css = getComputedStyle(canvas)
    const colours = ['--brand', '--brand-2', '--brand-3'].map((v) => css.getPropertyValue(v).trim())
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let cols = 0
    let rows = 0
    let cells: { a: number; v: number; c: string }[] = []
    const resize = () => {
      canvas.width = canvas.clientWidth
      canvas.height = canvas.clientHeight
      cols = Math.ceil(canvas.width / CELL)
      rows = Math.ceil(canvas.height / CELL)
      cells = Array.from({ length: cols * rows }, () => ({ a: Math.random() < density ? Math.random() : 0, v: 0, c: SNOW && Math.random() < 0.7 ? css.getPropertyValue('--snow').trim() : colours[(Math.random() * 3) | 0] }))
    }
    let frame = 0
    let tick = 0
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      tick++
      // bottom-up so a flake moves at most one cell per step
      for (let i = cells.length - 1; i >= 0; i--) {
        const p = cells[i]
        if (!still && SNOW) {
          // a falling flake moves one cell down every few frames
          if (p.a > 0 && tick % 12 === 0 && i + cols < cells.length && cells[i + cols].a === 0 && Math.random() < 0.6) {
            cells[i + cols] = { ...p, c: p.c }
            cells[i] = { a: 0, v: 0, c: p.c }
            continue
          }
          if (i < cols && p.a === 0 && Math.random() < density / 30) p.a = 0.4 + Math.random() * 0.6
          if (i >= cells.length - cols) p.a = Math.max(0, p.a - 0.02)
        } else if (!still) {
          if (p.v === 0 && Math.random() < density / 40) p.v = 0.04
          p.a += p.v
          if (p.a >= 1) p.v = -0.02
          if (p.a <= 0) (p.a = 0), (p.v = 0)
        }
        if (p.a <= 0) continue
        // fade towards the right so text on the left stays clear
        ctx.globalAlpha = p.a * 0.5 * (fade ? (i % cols) / cols : 1)
        ctx.fillStyle = p.c
        ctx.fillRect((i % cols) * CELL, Math.floor(i / cols) * CELL, CELL - 2, CELL - 2)
      }
      if (!still) frame = requestAnimationFrame(draw)
    }
    resize()
    draw()
    const ro = new ResizeObserver(() => resize())
    ro.observe(canvas)
    return () => (cancelAnimationFrame(frame), ro.disconnect())
  }, [density, fade, theme])
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
}
