import { useEffect, useRef } from 'react'
import { useKonami } from '@/hooks/screen/use-konami'
import { useAccess, useBackgroundEffects, useTheme } from '@/lib/app/theme'
import { createEngine } from './engine'
import { contour } from './scenes/contour'
import { numbers } from './scenes/numbers'
import { useBackdrop } from './store'
import { stillMotion } from '@/lib/app/motion/motion'

const FADE = 300

export function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null)
  const engine = useRef<ReturnType<typeof createEngine>>(undefined)
  const drawn = useRef(false)
  const scene = useBackdrop((s) => s.scene)
  useKonami(useBackdrop((s) => s.toggle))

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const created = createEngine(cv, ctx, {
      light: () => useTheme.getState().theme === 'light',
      motion: () => useBackgroundEffects.getState().waves,
      speed: () => useBackgroundEffects.getState().wavesLevel / 100,
      subscribe: (onChange) => {
        const offTheme = useTheme.subscribe(onChange)
        const offWaves = useBackgroundEffects.subscribe(
          (now, before) => now.waves !== before.waves && onChange(),
        )
        const offAccess = useAccess.subscribe(
          (now, before) => now.still !== before.still && onChange(),
        )
        return () => {
          offTheme()
          offWaves()
          offAccess()
        }
      },
    })
    engine.current = created
    return () => {
      created.destroy()
      engine.current = undefined
      drawn.current = false
    }
  }, [])

  useEffect(() => {
    const cv = ref.current
    const current = engine.current
    if (!cv || !current) return
    const swap = () => {
      current.setScene(scene === 'numbers' ? numbers() : contour())
      cv.style.opacity = ''
    }
    if (!drawn.current || stillMotion()) {
      drawn.current = true
      return swap()
    }
    cv.style.opacity = '0'
    const timer = setTimeout(swap, FADE)
    return () => clearTimeout(timer)
  }, [scene])

  return (
    <canvas
      ref={ref}
      data-scene={scene}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 size-full transition-opacity duration-300 print:hidden"
    />
  )
}
