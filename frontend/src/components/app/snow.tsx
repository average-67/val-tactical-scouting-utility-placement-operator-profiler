import { useEffect, useRef } from 'react'
import { LEVEL, useBackgroundEffects } from '@/lib/app/theme'

const FPS = 30

type Flake = { x: number; y: number; size: number; a: number; speed: number; sway: number }

const flakes = (W: number, H: number): Flake[] =>
  Array.from({ length: Math.round(((W * H) / 26000) * (LEVEL.max / LEVEL.normal)) }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    size: 3 + ((Math.random() * 3) | 0),
    a: 0.2 + Math.random() * 0.35,
    speed: 6 + Math.random() * 14,
    sway: Math.random() * 6.28,
  }))

export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let snow: Flake[] = []
    let frame = 0
    let last = 0

    const paint = (t: number) => {
      ctx.clearRect(0, 0, cv.width, cv.height)
      const moving = !still.matches
      const shown = Math.round(
        (snow.length * useBackgroundEffects.getState().snowLevel) / LEVEL.max,
      )
      for (const f of snow.slice(0, shown)) {
        if (moving) {
          f.y += f.speed / FPS
          f.x += Math.sin(t / 1800 + f.sway) * 0.15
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
      cv.width = innerWidth
      cv.height = innerHeight
      snow = flakes(innerWidth, innerHeight)
      recolour()
    }
    const start = () => {
      cancelAnimationFrame(frame)
      if (!still.matches) frame = requestAnimationFrame(tick)
      else paint(0)
    }
    layout()
    start()
    const offLevel = useBackgroundEffects.subscribe(
      (now, before) => now.snowLevel !== before.snowLevel && still.matches && paint(0),
    )
    const theme = new MutationObserver(recolour)
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    addEventListener('resize', layout)
    still.addEventListener('change', start)
    return () => {
      cancelAnimationFrame(frame)
      offLevel()
      theme.disconnect()
      removeEventListener('resize', layout)
      still.removeEventListener('change', start)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 print:hidden"
    />
  )
}
