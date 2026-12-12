import { useEffect, useRef } from 'react'
import { useTheme } from '@/lib/theme'
import { createEngine } from './engine'
import { contour } from './scenes/contour'

export function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const engine = createEngine(cv, ctx, { light: () => useTheme.getState().theme === 'light', subscribe: (onChange) => useTheme.subscribe(onChange) })
    engine.setScene(contour())
    return engine.destroy
  }, [])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 size-full print:hidden" />
}
