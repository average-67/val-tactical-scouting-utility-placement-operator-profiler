import { useEffect, useRef } from 'react'

const CELL = 4
const GAP = 1.1
const LINE = 0.06

const terrain = (x: number, y: number) =>
  Math.sin(x * 0.011) + Math.sin(y * 0.014) + Math.sin((x + y) * 0.007 + 1.3) + 0.8 * Math.sin(Math.hypot(x - 900, y - 300) * 0.012)

export function PixelMap() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const draw = () => {
      const w = (cv.width = Math.ceil(innerWidth / CELL))
      const h = (cv.height = Math.ceil(innerHeight / CELL))
      ctx.fillStyle = getComputedStyle(cv).getPropertyValue('--foreground').trim()
      ctx.globalAlpha = LINE * (document.documentElement.dataset.theme === 'light' ? 1.3 : 1)
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const v = terrain(x * CELL, y * CELL) * GAP
          if (v - Math.floor(v) < LINE) ctx.fillRect(x, y, 1, 1)
        }
      }
    }
    draw()
    const theme = new MutationObserver(draw)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    addEventListener('resize', draw)
    return () => {
      theme.disconnect()
      removeEventListener('resize', draw)
    }
  }, [])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 size-full [image-rendering:pixelated] print:hidden" />
}
