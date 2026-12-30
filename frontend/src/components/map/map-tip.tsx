import { useLayoutEffect, useRef, useState } from 'react'
import { TipBody } from '@/components/shared/tip-body'
import type { TipCard } from '@/lib/stats/tip'

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

type MapTipProps = { fx: number; fy: number; card: TipCard }

export function MapTip({ fx, fy, card }: MapTipProps) {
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
  }, [fx, fy, card])
  return (
    <div
      ref={ref}
      role="status"
      className="pointer-events-none absolute z-20 w-max max-w-[min(20rem,calc(100%-8px))] [&_.tip-surface]:max-w-full"
      style={{ left: at?.l ?? 0, top: at?.t ?? 0, visibility: at ? 'visible' : 'hidden' }}
    >
      <TipBody tip={card} />
    </div>
  )
}
