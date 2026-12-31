import { type PointerEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { carry, hold, release, toss } from '@/lib/app/winter/snow-bits'
import { type Bite, bitesPath, sweep } from '@/lib/app/winter/snow-bites'
import { FINE } from '@/lib/app/winter/winter-art'
import { cn } from '@/lib/utils'

const FILLED_AGAIN = 9000
const POWDER = 0.5

type SnowBedProps = {
  live: boolean
  width: number | string
  height: number
  className?: string
  children: ReactNode
}

export function SnowBed({ live, width, height, className, children }: SnowBedProps) {
  const id = useId()
  const bed = useRef<SVGSVGElement>(null)
  const moved = useRef(0)
  const last = useRef<{ x: number; y: number }>(undefined)
  const [bites, setBites] = useState<Bite[]>([])
  const oldest = bites[0]?.at
  useEffect(() => {
    if (oldest === undefined) return
    const fill = setTimeout(
      () => setBites((b) => b.filter((one) => one.at > oldest)),
      oldest + FILLED_AGAIN - Date.now(),
    )
    return () => clearTimeout(fill)
  }, [oldest])

  const cellAt = (e: PointerEvent) => {
    const screen = bed.current?.getScreenCTM()
    if (!screen) return
    const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(screen.inverse())
    return { x: at.x / FINE, y: at.y / FINE }
  }
  const clean = (e: PointerEvent) => {
    const to = cellAt(e)
    if (!to) return
    const from = last.current ?? to
    last.current = to
    setBites((b) => sweep(b, from, to, Date.now()))
    if (Math.random() < POWDER)
      toss(e.clientX, e.clientY, 2, Math.max(-120, Math.min(120, e.movementX * 12)))
  }
  const grab = (e: PointerEvent) => {
    const at = cellAt(e)
    if (e.button !== 0 || !at) return
    setBites((b) => [...b, { at: Date.now(), x: Math.floor(at.x), y: Math.floor(at.y), big: true }])
    toss(e.clientX, e.clientY, 8)
    if (e.pointerType === 'touch') return
    bed.current?.setPointerCapture(e.pointerId)
    moved.current = e.timeStamp
    hold(e.clientX, e.clientY)
  }
  const move = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    if (!bed.current?.hasPointerCapture(e.pointerId)) return clean(e)
    carry(e.clientX, e.clientY, (e.timeStamp - moved.current) / 1000)
    moved.current = e.timeStamp
  }
  const leave = () => {
    last.current = undefined
  }

  return (
    <svg
      ref={bed}
      aria-hidden
      width={width}
      height={height}
      className={cn(
        className,
        live && 'pointer-events-auto cursor-grab select-none active:cursor-grabbing',
      )}
      onPointerDown={live ? grab : undefined}
      onPointerMove={live ? move : undefined}
      onPointerLeave={leave}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <mask id={id}>
        <rect width="100%" height="100%" fill="white" />
        <path d={bitesPath(bites)} transform={`scale(${FINE})`} shapeRendering="crispEdges" />
      </mask>
      <g mask={`url(#${id})`}>{children}</g>
    </svg>
  )
}
