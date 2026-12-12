import { useEffect, useRef } from 'react'
import { useKonami } from '@/lib/konami'
import { useTheme } from '@/lib/theme'
import { createEngine } from './engine'
import { contour } from './scenes/contour'
import { numbers } from './scenes/numbers'
import { useBackdrop } from './store'

export function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null)
  const engine = useRef<ReturnType<typeof createEngine>>(undefined)
  const scene = useBackdrop((s) => s.scene)
  useKonami(useBackdrop((s) => s.toggle))

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const created = createEngine(cv, ctx, { light: () => useTheme.getState().theme === 'light', subscribe: (onChange) => useTheme.subscribe(onChange) })
    engine.current = created
    return () => {
      created.destroy()
      engine.current = undefined
    }
  }, [])

  useEffect(() => {
    engine.current?.setScene(scene === 'numbers' ? numbers() : contour())
  }, [scene])

  return <canvas ref={ref} data-scene={scene} aria-hidden className="pointer-events-none fixed inset-0 -z-10 size-full print:hidden" />
}
