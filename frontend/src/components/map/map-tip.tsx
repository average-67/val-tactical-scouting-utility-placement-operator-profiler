import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TipBody } from '@/components/shared/tips/tip-body'
import { grown, rem } from '@/lib/app/grow'
import { placeOnMap } from '@/lib/app/tips/tip-place'
import type { TipCard } from '@/lib/stats/tip'

type MapTipProps = { fx: number; fy: number; card: TipCard; onClose: () => void }

export function MapTip({ fx, fy, card, onClose }: MapTipProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<{ left: number; top: number }>()
  useLayoutEffect(() => {
    const el = ref.current
    const box = el?.offsetParent
    if (!el || !box) return
    const by = grown()
    const [width, height] = [box.clientWidth / by, box.clientHeight / by]
    const bubble = { width: el.offsetWidth / by, height: el.offsetHeight / by }
    const next = placeOnMap({ x: fx * width, y: fy * height }, bubble, { width, height })
    setAt((p) => (p?.left === next.left && p.top === next.top ? p : next))
  }, [fx, fy, card])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return
      e.preventDefault()
      e.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  return (
    <div
      ref={ref}
      role="status"
      className="pointer-events-none absolute z-20 w-max max-w-[min(calc(20rem*var(--fs,1)),calc(100%-0.5rem))] [&_.tip-surface]:max-w-full"
      style={{
        left: rem(at?.left ?? 0),
        top: rem(at?.top ?? 0),
        visibility: at ? 'visible' : 'hidden',
      }}
    >
      <TipBody tip={card} />
    </div>
  )
}
