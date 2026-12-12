import { useEffect, useRef, useState } from 'react'

const CELL = 8

// Pixel snow is part of the look all year (user choice, 2026-12-11); it lies still.
export const SNOW = true

/** Pixel squares in the game's colours, drawn once behind a band (header, page head). */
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
    let cols = 0
    let cells: { a: number; c: string }[] = []
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      cells.forEach((p, i) => {
        if (p.a <= 0) return
        // fade towards the right so text on the left stays clear
        ctx.globalAlpha = p.a * 0.5 * (fade ? (i % cols) / cols : 1)
        ctx.fillStyle = p.c
        ctx.fillRect((i % cols) * CELL, Math.floor(i / cols) * CELL, CELL - 2, CELL - 2)
      })
    }
    const resize = () => {
      canvas.width = canvas.clientWidth
      canvas.height = canvas.clientHeight
      cols = Math.ceil(canvas.width / CELL)
      const rows = Math.ceil(canvas.height / CELL)
      cells = Array.from({ length: cols * rows }, () => ({ a: Math.random() < density ? Math.random() : 0, c: SNOW && Math.random() < 0.7 ? css.getPropertyValue('--snow').trim() : colours[(Math.random() * 3) | 0] }))
      draw()
    }
    resize()
    const ro = new ResizeObserver(() => resize())
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [density, fade, theme])
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
}
