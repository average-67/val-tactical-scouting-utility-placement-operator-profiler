import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

type MapTipProps = {
  fx: number
  fy: number
  children: ReactNode
  className?: string
}

export function MapTip({ fx, fy, children, className }: MapTipProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<{ l: number; t: number }>()
  useLayoutEffect(() => {
    const el = ref.current
    const box = el?.offsetParent
    if (!el || !box) return
    const [W, H, w, h] = [box.clientWidth, box.clientHeight, el.offsetWidth, el.offsetHeight]
    const x = fx * W
    const l = clamp(x + 14 + w > W - 4 ? x - 14 - w : x + 14, 4, Math.max(4, W - w - 4))
    const t = clamp(fy * H - h / 2, 4, Math.max(4, H - h - 4))
    setAt((p) => (p && p.l === l && p.t === t ? p : { l, t }))
  }, [fx, fy, children, className])
  return (
    <div
      ref={ref}
      role="status"
      className={cn(
        'absolute z-20 w-max max-w-[min(220px,calc(100%-8px))] rounded-md border border-border bg-popover px-3 py-2 text-label text-popover-foreground shadow-3',
        className,
      )}
      style={{ left: at?.l ?? 0, top: at?.t ?? 0, visibility: at ? 'visible' : 'hidden' }}
    >
      {children}
    </div>
  )
}
