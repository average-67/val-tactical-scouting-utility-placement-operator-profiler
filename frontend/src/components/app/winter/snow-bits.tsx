import { useEffect, useRef } from 'react'
import { loose, onWake, step } from '@/lib/app/snow-bits'

const BALL = ['.www.', 'wwwww', 'wwwww', 'wwwws', '.wss.']

/** The loose snow of `lib/app/snow-bits`, drawn over the page. It runs only while something moves. */
export function SnowBits() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    let frame = 0
    let last = 0
    let cap = ''
    let shade = ''

    const cell = (x: number, y: number, size: number, fill: string) => {
      ctx.fillStyle = fill
      ctx.fillRect(Math.round(x), Math.round(y), size, size)
    }
    const paint = () => {
      ctx.clearRect(0, 0, cv.width, cv.height)
      for (const b of loose.bits) {
        ctx.globalAlpha = Math.min(1, b.life * 3)
        cell(b.x, b.y + 2, b.size, shade)
        cell(b.x, b.y, b.size, cap)
      }
      ctx.globalAlpha = 1
      for (const f of loose.falling) {
        const at = f.at()
        if (!at) continue
        const x = at.x + Math.sin(f.above / 22 + f.sway) * Math.min(7, f.above / 6)
        cell(x, at.y - f.above + 1, 3, shade)
        cell(x, at.y - f.above, 3, cap)
      }
      for (const ball of loose.held ? [...loose.flying, loose.held] : loose.flying)
        BALL.forEach((row, y) =>
          [...row].forEach((c, x) => {
            if (c !== '.') cell(ball.x + x * 3 - 7, ball.y + y * 3 - 7, 3, c === 'w' ? cap : shade)
          }),
        )
    }
    const tick = (t: number) => {
      const more = step(Math.min((t - last) / 1000, 0.05), cv.width, cv.height)
      last = t
      paint()
      frame = more ? requestAnimationFrame(tick) : 0
    }
    const sleep = onWake(() => {
      if (frame) return
      const css = getComputedStyle(cv)
      cap = css.getPropertyValue('--snow-cap').trim()
      shade = css.getPropertyValue('--snow-shade').trim()
      cv.width = innerWidth
      cv.height = innerHeight
      last = performance.now()
      frame = requestAnimationFrame(tick)
    })
    return () => {
      sleep()
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-40 print:hidden" />
  )
}
