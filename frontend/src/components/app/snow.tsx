import { useEffect, useRef } from 'react'
import { LEVEL, useBackgroundEffects } from '@/lib/app/theme'
import { stillMotion } from '@/lib/app/motion'
import { inView } from '@/lib/app/snow-land'
import { sky, snowOn, type Weather } from '@/lib/app/snowfall'
import { cn } from '@/lib/utils'

const FPS = 30
const REST = 120 // ms without a move before the air is still again

type SnowProps = { boxed?: boolean }

/** Falling snow behind the page, or `boxed` in the element around it. It fills the drifts of `components/app/winter`. */
export function Snow({ boxed = false }: SnowProps) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let above = sky(0, 0, 1)
    let frame = 0
    let last = 0
    let hand = { x: 0, y: 0, vx: 0, vy: 0, at: -REST }

    const weather = (t: number, dt: number): Weather => {
      const { left, top } = boxed ? cv.getBoundingClientRect() : { left: 0, top: 0 }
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
      if (document.hidden || t - last < 1000 / FPS - 2) return
      const dt = Math.min((t - last) / 1000, 0.1)
      if (!stillMotion()) snowOn(above, inView(boxed, innerHeight), weather(t, dt))
      last = t
      paint()
    }
    const recolour = () => {
      ctx.fillStyle = getComputedStyle(cv).getPropertyValue('--snow').trim()
      paint()
    }
    const layout = () => {
      cv.width = boxed ? cv.clientWidth : innerWidth
      cv.height = boxed ? cv.clientHeight : innerHeight
      above = sky(cv.width, cv.height, boxed ? 13000 : 22000)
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
      const speed = (by: number) => Math.max(-600, Math.min(600, by / s))
      hand = {
        x: e.clientX,
        y: e.clientY,
        vx: speed(e.clientX - hand.x),
        vy: speed(e.clientY - hand.y),
        at: e.timeStamp,
      }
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
