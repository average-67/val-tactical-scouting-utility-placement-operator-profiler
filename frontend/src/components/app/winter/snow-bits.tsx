import { grown } from '@/lib/app/grow'
import { sinceFrame } from '@/lib/app/motion/motion'
import { useEffect, useRef } from 'react'
import { loose, onWake, step } from '@/lib/app/winter/snow-bits'

const BALL = ['.www.', 'wwwww', 'wwwww', 'wwwws', '.wss.']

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
    let by = 1

    const cell = (x: number, y: number, size: number, fill: string) => {
      ctx.fillStyle = fill
      ctx.fillRect(x, y, size * by, size * by)
    }
    const paint = () => {
      ctx.clearRect(0, 0, cv.width, cv.height)
      for (const b of loose.bits) {
        ctx.globalAlpha = Math.min(1, b.life)
        cell(b.x, b.y + by, b.size, shade)
        cell(b.x, b.y, b.size, cap)
      }
      ctx.globalAlpha = 1
      for (const ball of loose.held ? [...loose.flying, loose.held] : loose.flying)
        BALL.forEach((row, y) =>
          [...row].forEach((c, x) => {
            if (c === '.') return
            cell(ball.x + (x * 3 - 7) * by, ball.y + (y * 3 - 7) * by, 3, c === 'w' ? cap : shade)
          }),
        )
    }
    const tick = (t: number) => {
      const more = step(sinceFrame(t, last), cv.width, cv.height)
      last = t
      paint()
      frame = more ? requestAnimationFrame(tick) : 0
    }
    const sleep = onWake(() => {
      if (frame) return
      const css = getComputedStyle(cv)
      cap = css.getPropertyValue('--snow-cap').trim()
      shade = css.getPropertyValue('--snow-shade').trim()
      by = grown()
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
