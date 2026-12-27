import { useEffect, useRef } from 'react'
import { LEVEL, useBackgroundEffects } from '@/lib/app/theme'
import { stillMotion } from '@/lib/app/motion'
import { cn } from '@/lib/utils'

const FPS = 15
const WIND = 120 // px around the pointer where flakes give way

type Flake = { x: number; y: number; size: number; a: number; speed: number; sway: number }

// A near flake is bigger, brighter and faster than a far one.
const flakes = (W: number, H: number, room: number): Flake[] =>
  Array.from({ length: Math.round((W * H) / room) }, () => {
    const near = Math.random() ** 1.5
    return {
      x: Math.random() * W,
      y: Math.random() * H,
      size: 2 + Math.round(near * 3),
      a: 0.25 + near * 0.45,
      speed: 6 + near * 14,
      sway: Math.random() * 6.28,
    }
  })

type SnowProps = { boxed?: boolean }

/** Falling snow behind the page, or `boxed` in the element around it. */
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

    const giveWay = (f: Flake) => {
      if (!hand) return
      const dx = f.x - hand.clientX
      const dy = f.y - hand.clientY
      const near = 1 - Math.hypot(dx, dy) / WIND
      if (near > 0) f.x += Math.sign(dx || 1) * near * 9
    }
    const paint = (t: number) => {
      ctx.clearRect(0, 0, cv.width, cv.height)
      const moving = !still.matches && !stillMotion()
      const pace = useBackgroundEffects.getState().snowLevel / LEVEL.normal
      for (const f of snow) {
        if (moving) {
          f.y += (f.speed * pace) / FPS
          f.x += (Math.sin(t / 1800 + f.sway) * 4.5 * pace) / FPS
          giveWay(f)
          if (f.y > cv.height) {
            f.y = -f.size
            f.x = Math.random() * cv.width
          }
        }
        ctx.globalAlpha = f.a
        ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size)
      }
    }
    const tick = (t: number) => {
      frame = requestAnimationFrame(tick)
      if (document.hidden || t - last < 1000 / FPS) return
      last = t
      paint(t)
    }
    const recolour = () => {
      ctx.fillStyle = getComputedStyle(cv).getPropertyValue('--snow').trim()
      paint(performance.now())
    }
    const layout = () => {
      cv.width = boxed ? cv.clientWidth : innerWidth
      cv.height = boxed ? cv.clientHeight : innerHeight
      snow = flakes(cv.width, cv.height, boxed ? 2600 : 22000)
      recolour()
    }
    const start = () => {
      cancelAnimationFrame(frame)
      if (!still.matches) frame = requestAnimationFrame(tick)
      else paint(0)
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
        'pointer-events-none inset-0 print:hidden',
        boxed ? 'absolute size-full' : 'fixed -z-10',
      )}
    />
  )
}
