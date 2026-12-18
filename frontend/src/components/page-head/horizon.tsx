import { useEffect, useRef } from 'react'
import { useTheme } from '@/lib/app/theme'

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const P = 3
const OFF = -999

export function Horizon() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    const head = cv?.parentElement
    if (!cv || !ctx || !head) return
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let w = 0
    let h = 0
    let mx = OFF
    let my = OFF
    let t = 0
    let last = 0
    let frame = 0
    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      for (let y = 0; y < h; y++) {
        const r = y / h
        for (let x = 0; x < w; x++) {
          const near = Math.max(
            0,
            1 - (Math.sqrt(Math.abs(x - mx)) + Math.sqrt(Math.abs(y - my))) / 6,
          )
          const k =
            r ** 1.3 *
            (0.62 + 0.38 * Math.sin(1.33 + t / 1500 - x * 0.045 + r * 2)) *
            (0.8 + 0.2 * Math.sin(0.87 + t / 2300 + x * 0.011))
          if (BAYER[(y % 4) * 4 + (x % 4)] / 16 >= k && (near < 0.12 || x % 2 || y % 2)) continue
          ctx.globalAlpha = Math.min(1, 0.18 + 0.5 * r + near * 0.5)
          ctx.fillRect(x, y, 1, 1)
        }
      }
    }
    const size = () => {
      w = cv.width = Math.ceil(cv.clientWidth / P)
      h = cv.height = Math.round(cv.clientHeight / P)
      ctx.fillStyle = getComputedStyle(cv).getPropertyValue('--brand').trim()
      draw()
    }
    const tick = (now: number) => {
      if (still.matches) mx = my = OFF
      t += now - last
      last = now
      draw()
      frame = mx === OFF ? 0 : requestAnimationFrame(tick)
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || still.matches) return
      const b = cv.getBoundingClientRect()
      mx = (e.clientX - b.left) / P
      my = (e.clientY - b.top) / P
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    const leave = () => {
      mx = my = OFF
    }
    const observer = new ResizeObserver(size)
    observer.observe(cv)
    const unsubscribe = useTheme.subscribe(size)
    head.addEventListener('pointermove', move, { passive: true })
    head.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      unsubscribe()
      head.removeEventListener('pointermove', move)
      head.removeEventListener('pointerleave', leave)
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
