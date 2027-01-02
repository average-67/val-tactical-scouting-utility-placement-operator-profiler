import { useEffect, useMemo, useRef } from 'react'
import { stillMotion } from '@/lib/app/motion/motion'
import { dotField, type HeatPoint } from '@/lib/map/dots'
import { paintDots } from './dot-paint'
import { FEWER_RAMP, HEAT_RAMP, MORE_RAMP } from './heat-legend'

type HeatLayerProps = {
  points: HeatPoint[]
  against?: boolean
  lit?: (spot: { u: number; v: number }) => boolean
  detail?: number
}

export function HeatLayer({ points, against = false, lit, detail = 1 }: HeatLayerProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const draw = useRef<() => void>(() => {})
  const dots = useMemo(() => dotField(points), [points])
  const litKey = lit ? dots.map((d) => (lit(d) ? '1' : '0')).join('') : ''
  useEffect(() => {
    draw.current = () =>
      ref.current?.parentElement &&
      paintDots(ref.current, dots, {
        more: against ? MORE_RAMP : HEAT_RAMP,
        fewer: FEWER_RAMP,
        lit: litKey ? [...litKey].map((k) => k === '1') : undefined,
        detail: Math.min(3, detail),
      })
    draw.current()
  }, [dots, against, litKey, detail])
  useEffect(() => {
    if (stillMotion()) return
    ref.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'steps(4)' })
  }, [dots])
  useEffect(() => {
    const el = ref.current?.parentElement
    if (!el) return
    const redraw = () => draw.current()
    const ro = new ResizeObserver(redraw)
    ro.observe(el)
    const mo = new MutationObserver(redraw)
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-game', 'data-palette', 'data-contrast', 'class'],
    })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [])
  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pixels pointer-events-none absolute inset-0 size-full"
    />
  )
}
