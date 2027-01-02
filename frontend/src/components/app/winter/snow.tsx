import { useEffect, useRef } from 'react'
import { grown, ungrown } from '@/lib/app/grow'
import { LEVEL, useBackgroundEffects } from '@/lib/app/theme'
import { stillMotion } from '@/lib/app/motion/motion'
import { inView } from '@/lib/app/winter/snow-land'
import { sky, snowOn, type Weather } from '@/lib/app/winter/snowfall'
import { cn } from '@/lib/utils'

const FPS = 30
const REST = 120

type SnowProps = { boxed?: boolean }

export function Snow({ boxed = false }: SnowProps) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let above = sky(0, 0, 1)
    let by = 1
    let frame = 0
    let last = 0
    let hand = { x: 0, y: 0, vx: 0, vy: 0, at: -REST }

    const weather = (t: number, dt: number): Weather => {
      const { left, top } = boxed ? ungrown(cv.getBoundingClientRect()) : { left: 0, top: 0 }
      return {
        t,
        dt,
        left,
        top,
        pace: useBackgroundEffects.getState().snowLevel / LEVEL.normal,
        hand: t - hand.at < REST ? { ...hand, x: hand.x - left, y: hand.y - top } : undefined,
      }
    }
    const paint = () => {
      ctx.clearRect(0, 0, cv.width, cv.height)
      for (const f of above.flakes) {
        ctx.globalAlpha = f.a * Math.max(0, f.life)
        ctx.fillRect(f.x, f.y, f.size, f.size)
      }
    }
    const tick = (t: number) => {
      frame = requestAnimationFrame(tick)
      if (!cv.width || document.hidden || t - last < 1000 / FPS - 2) return
      const dt = Math.min((t - last) / 1000, 0.1)
      if (!stillMotion()) snowOn(above, inView(boxed, innerHeight / by), weather(t, dt))
      last = t
      paint()
    }
    const recolour = () => {
      ctx.fillStyle = getComputedStyle(cv).getPropertyValue('--snow').trim()
      paint()
    }
    const layout = () => {
      by = grown()
      cv.width = boxed ? cv.clientWidth : innerWidth
      cv.height = boxed ? cv.clientHeight : innerHeight
      ctx.scale(by, by)
      const [width, height] = [cv.width / by, cv.height / by]
      if (above.width === width) above.height = height
      else above = sky(width, height, boxed ? 13000 : 22000)
      recolour()
    }
    const start = () => {
      cancelAnimationFrame(frame)
      if (!still.matches) frame = requestAnimationFrame(tick)
      else paint()
    }
    layout()
    start()
    const theme = new MutationObserver(recolour)
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    const box = boxed ? new ResizeObserver(layout) : undefined
    box?.observe(cv)
    const feel = (e: PointerEvent) => {
      const s = Math.max(0.008, (e.timeStamp - hand.at) / 1000)
      const speed = (way: number) => Math.max(-600, Math.min(600, way / s))
      const [x, y] = [e.clientX / by, e.clientY / by]
      hand = { x, y, vx: speed(x - hand.x), vy: speed(y - hand.y), at: e.timeStamp }
    }
    addEventListener('pointermove', feel, { passive: true })
    addEventListener('resize', layout)
    still.addEventListener('change', start)
    return () => {
      cancelAnimationFrame(frame)
      theme.disconnect()
      box?.disconnect()
      removeEventListener('pointermove', feel)
      removeEventListener('resize', layout)
      still.removeEventListener('change', start)
    }
  }, [boxed])

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={cn(
        'pointer-events-none inset-0 -z-10 print:hidden',
        boxed ? 'absolute size-full' : 'fixed',
      )}
    />
  )
}
