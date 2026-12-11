import { useEffect, useRef } from 'react'

const CELL = 8

/** Twinkling pixel squares in the game's colours, drawn behind a band (header, page head). */
export function PixelField({ density = 0.035 }: { density?: number }) {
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
      cells = Array.from({ length: cols * rows }, () => ({ a: Math.random() < density ? Math.random() : 0, v: 0, c: colours[(Math.random() * 3) | 0] }))
    }
    let frame = 0
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      for (let i = 0; i < cells.length; i++) {
        const p = cells[i]
        if (!still) {
          if (p.v === 0 && Math.random() < density / 40) p.v = 0.04
          p.a += p.v
          if (p.a >= 1) p.v = -0.02
          if (p.a <= 0) (p.a = 0), (p.v = 0)
        }
        if (p.a <= 0) continue
        // fade towards the right so text on the left stays clear
        ctx.globalAlpha = p.a * 0.5 * ((i % cols) / cols)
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
  }, [density])
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
}
