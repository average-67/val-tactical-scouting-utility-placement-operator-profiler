import { useEffect, useRef } from 'react'
import { useTheme } from '@/lib/app/theme'

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

export function Horizon() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const draw = () => {
      const w = (cv.width = Math.ceil(cv.clientWidth / 3))
      const h = (cv.height = Math.round(cv.clientHeight / 3))
      ctx.fillStyle = getComputedStyle(cv).getPropertyValue('--brand').trim()
      for (let y = 0; y < h; y++) {
        const r = y / h
        ctx.globalAlpha = 0.18 + 0.5 * r
        for (let x = 0; x < w; x++) {
          const k =
            r ** 1.3 *
            (0.62 + 0.38 * Math.sin(1.33 - x * 0.045 + r * 2)) *
            (0.8 + 0.2 * Math.sin(0.87 + x * 0.011))
          if (BAYER[(y % 4) * 4 + (x % 4)] / 16 < k) ctx.fillRect(x, y, 1, 1)
        }
      }
    }
    const size = new ResizeObserver(draw)
    size.observe(cv)
    const unsubscribe = useTheme.subscribe(draw)
    return () => {
      size.disconnect()
      unsubscribe()
    }
  }, [])
  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 h-12 w-full [image-rendering:pixelated] lg:h-18"
    />
  )
}
