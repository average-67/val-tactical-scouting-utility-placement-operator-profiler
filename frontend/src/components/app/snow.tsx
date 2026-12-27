import { useEffect, useRef } from 'react'
import { LEVEL, useBackgroundEffects } from '@/lib/app/theme'
import { stillMotion } from '@/lib/app/motion'
import { aim, inView, touch } from '@/lib/app/snow-land'
import { cn } from '@/lib/utils'

const FPS = 30
const WIND = 140 // px around the pointer where flakes give way
const MELT = 1.2 // s a flake takes to sink into the snow it landed on
const CARRIED = 0.5 // part of the new flakes the wind takes to a place that misses snow

type Flake = {
  x: number
  y: number
  near: number
  size: number
  a: number
  sway: number
  push: number
  /** 1 while it falls, then down to 0 after it landed */
  life: number
}

// A near flake is bigger, brighter and faster than a far one.
const flakes = (W: number, H: number, room: number): Flake[] =>
  Array.from({ length: Math.round((W * H) / room) }, () => {
    const near = Math.random() ** 1.5
    return {
      x: Math.random() * W,
      y: Math.random() * H,
      near,
      size: 2 + Math.round(near * 3),
      a: 0.25 + near * 0.45,
      sway: Math.random() * 6.28,
      push: 0,
      life: 1,
    }
  })

type SnowProps = { boxed?: boolean }

/** Falling snow behind the page, or `boxed` in the element around it. It comes to rest on the ledges of `lib/app/snow-land`. */
export function Snow({ boxed = false }: SnowProps) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let snow: Flake[] = []
    let frame = 0
    let last = 0
    let hand: PointerEvent | undefined

    const giveWay = (f: Flake, dt: number) => {
      if (hand) {
        const dx = f.x - hand.clientX
        const close = 1 - Math.hypot(dx, f.y - hand.clientY) / WIND
        if (close > 0) f.push += Math.sign(dx || 1) * close * 220 * dt
      }
      f.push *= Math.exp(-1.6 * dt)
      f.x += f.push * dt
    }
    const move = (t: number, dt: number) => {
      const pace = useBackgroundEffects.getState().snowLevel / LEVEL.normal
      const { left, top } = boxed ? cv.getBoundingClientRect() : { left: 0, top: 0 }
      const places = inView(boxed, innerHeight)
      const breath = Math.sin(t / 9000) * 0.6 + Math.sin(t / 3700) * 0.4
      for (const f of snow) {
        if (f.life < 1) f.life -= dt / MELT
        else {
          const before = f.y
          const float = 1 + 0.3 * Math.sin(t / 2300 + f.sway * 2)
          f.y += (6 + f.near * 14) * float * pace * dt
          f.x += (breath * 5 + Math.sin(t / 2600 + f.sway) * 5) * (0.4 + f.near) * pace * dt
          giveWay(f, dt)
          const lies = touch(places, f.x + left, before + f.size + top, f.y + f.size + top)
          if (lies) {
            f.y = lies.y - top - f.size
            f.life -= 0.01
            lies.land(f.size)
          }
        }
        if (f.life > 0 && f.y < cv.height) continue
        const to = Math.random() < CARRIED ? aim(places) : undefined
        f.x = to === undefined ? Math.random() * cv.width : to - left + (Math.random() - 0.5) * 24
        f.y = -f.size
        f.push = 0
        f.life = 1
      }
    }
    const paint = () => {
      ctx.clearRect(0, 0, cv.width, cv.height)
      for (const f of snow) {
        ctx.globalAlpha = f.a * Math.max(0, f.life)
        ctx.fillRect(f.x, f.y, f.size, f.size)
      }
    }
    const tick = (t: number) => {
      frame = requestAnimationFrame(tick)
      if (document.hidden || t - last < 1000 / FPS - 2) return
      if (!stillMotion()) move(t, Math.min((t - last) / 1000, 0.1))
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
      snow = flakes(cv.width, cv.height, boxed ? 9000 : 22000)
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
    const feel = (e: PointerEvent) => (hand = e)
    if (!boxed) addEventListener('pointermove', feel, { passive: true })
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
