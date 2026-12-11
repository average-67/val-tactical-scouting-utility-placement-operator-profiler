import { type CSSProperties, type HTMLAttributes, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Maximize2, Minimize2, Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Zoom and pan for the maps of both apps. The view is in fractions of the frame: a map point (u, v) sits at (u * s + tx, v * s + ty). */
export type ZoomView = { s: number; tx: number; ty: number }
export const MAX_ZOOM = 4
const HOME: ZoomView = { s: 1, tx: 0, ty: 0 }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const fit = (v: ZoomView): ZoomView => {
  const s = clamp(v.s, 1, MAX_ZOOM)
  return { s, tx: clamp(v.tx, 1 - s, 0), ty: clamp(v.ty, 1 - s, 0) }
}

/** Counter-scale for a mark inside the zoomed layer: it keeps its screen size while the map grows. Spread into `style`. */
export const KEEP_SIZE: CSSProperties = { scale: 'calc(1 / var(--s, 1))' }

export function useMapZoom() {
  const frame = useRef<HTMLDivElement>(null)
  const now = useRef<ZoomView>(HOME)
  const [view, setView] = useState<ZoomView>(HOME)
  const [glide, setGlide] = useState(false)
  const [detail, setDetail] = useState(1)
  const apply = useCallback((next: (v: ZoomView) => ZoomView, smooth = false) => {
    now.current = fit(next(now.current))
    setGlide(smooth)
    setView(now.current)
  }, [])
  /** Multiply the zoom by `k`, keeping the screen point (cx, cy), in 0..1 of the frame, where it is. */
  const zoomAt = useCallback(
    (k: number, cx = 0.5, cy = 0.5, smooth = false) =>
      apply((v) => {
        const s = clamp(v.s * k, 1, MAX_ZOOM)
        return { s, tx: cx - ((cx - v.tx) / v.s) * s, ty: cy - ((cy - v.ty) / v.s) * s }
      }, smooth),
    [apply],
  )
  const panBy = useCallback((dx: number, dy: number, smooth = false) => apply((v) => ({ ...v, tx: v.tx + dx, ty: v.ty + dy }), smooth), [apply])
  const reset = useCallback(() => apply(() => HOME, true), [apply])
  // the heat canvas repaints at the settled zoom, not on every wheel tick
  useEffect(() => {
    const t = setTimeout(() => setDetail(Math.round(view.s * 2) / 2), 180)
    return () => clearTimeout(t)
  }, [view.s])
  return {
    frame,
    now,
    view,
    glide,
    detail,
    zoomAt,
    panBy,
    reset,
    /** Screen fractions (0..1 of the frame) to map u, v. */
    toMap: (fx: number, fy: number) => ({ u: (fx - view.tx) / view.s, v: (fy - view.ty) / view.s }),
    /** Map u, v to screen fractions of the frame. */
    toScreen: (u: number, v: number) => ({ fx: u * view.s + view.tx, fy: v * view.s + view.ty }),
    /** The map u, v under a pointer event. */
    at(e: { clientX: number; clientY: number }) {
      const r = frame.current!.getBoundingClientRect()
      return this.toMap((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
    },
  }
}
export type MapZoom = ReturnType<typeof useMapZoom>

type Ui = 'always' | 'hover' | 'none'

/**
 * The square frame of a map. Children draw in the zoomed layer (map units, 0..1; give marks `KEEP_SIZE`); `overlay` draws in
 * screen space on top (labels, tooltips) and is never scaled. Ctrl or cmd + wheel and pinch zoom, drag pans when zoomed,
 * double-click zooms in, + - 0 and arrows work when the frame has focus. Plain wheel still scrolls the page.
 */
export function ZoomFrame({ zoom, label, ui = 'always', overlay, children, className, ...rest }: { zoom: MapZoom; label: string; ui?: Ui; overlay?: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  const { frame, view, glide, zoomAt, panBy, reset, now } = zoom
  const wrap = useRef<HTMLDivElement>(null)
  const [full, setFull] = useState(false)
  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === wrap.current)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  useEffect(() => {
    const el = frame.current
    if (!el) return
    const ptrs = new Map<number, { x: number; y: number }>()
    let moved = false
    let start = { x: 0, y: 0 }
    const skip = (e: Event) => !!(e.target as Element).closest?.('[data-zoom-ui]')
    const box = () => el.getBoundingClientRect()
    const pair = () => {
      const [a, b] = [...ptrs.values()]
      return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    }
    const down = (e: PointerEvent) => {
      if (skip(e) || (e.pointerType === 'mouse' && e.button !== 0)) return
      if (!ptrs.size) {
        moved = false
        start = { x: e.clientX, y: e.clientY }
      }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    const move = (e: PointerEvent) => {
      const p = ptrs.get(e.pointerId)
      if (!p) return
      const r = box()
      if (ptrs.size === 2) {
        const before = pair()
        ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const after = pair()
        moved = true
        zoomAt(after.d / before.d, (after.x - r.left) / r.width, (after.y - r.top) / r.height)
        panBy((after.x - before.x) / r.width, (after.y - before.y) / r.height)
        return
      }
      if (now.current.s <= 1) return
      if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return
      if (!moved) el.setPointerCapture(e.pointerId)
      moved = true
      panBy((e.clientX - p.x) / r.width, (e.clientY - p.y) / r.height)
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    const up = (e: PointerEvent) => void ptrs.delete(e.pointerId)
    const wheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey) || skip(e)) return
      e.preventDefault()
      const r = box()
      zoomAt(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.1 : 0.005)), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
    }
    const dbl = (e: MouseEvent) => {
      if (skip(e) || (e.target as Element).closest('button')) return
      const r = box()
      if (now.current.s >= MAX_ZOOM) reset()
      else zoomAt(2, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, true)
    }
    const click = (e: MouseEvent) => {
      if (!moved) return
      moved = false
      e.stopPropagation() // a drag is not a click: it must not pin or unpin
    }
    const key = (e: KeyboardEvent) => {
      if (e.target !== el || e.ctrlKey || e.metaKey || e.altKey) return
      const step = 0.12
      const pan: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
      if (e.key === '+' || e.key === '=') zoomAt(1.5, 0.5, 0.5, true)
      else if (e.key === '-' || e.key === '_') zoomAt(1 / 1.5, 0.5, 0.5, true)
      else if (e.key === '0') reset()
      else if (pan[e.key] && now.current.s > 1) panBy(...pan[e.key], true)
      else return
      e.preventDefault()
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('dblclick', dbl)
    el.addEventListener('click', click, true)
    el.addEventListener('keydown', key)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('dblclick', dbl)
      el.removeEventListener('click', click, true)
      el.removeEventListener('keydown', key)
    }
  }, [frame, now, zoomAt, panBy, reset])
  const btn = 'grid size-7 place-items-center text-muted-foreground outline-offset-1 hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40 disabled:hover:bg-transparent'
  const canFull = typeof document !== 'undefined' && document.fullscreenEnabled
  return (
    <div ref={wrap} className="[&:fullscreen]:grid [&:fullscreen]:place-items-center [&:fullscreen]:bg-background">
      <div
        ref={frame}
        role="group"
        aria-label={`${label}. Zoom with the buttons, plus and minus keys, or ctrl and scroll; arrow keys pan when zoomed.`}
        tabIndex={0}
        {...rest}
        className={cn('group/map relative isolate overflow-hidden outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring [:fullscreen>&]:w-[min(94vw,94vh)]', className)}
        style={{ touchAction: view.s > 1 ? 'none' : 'pan-x pan-y' }}
      >
        <div
          className={cn(
            'absolute inset-0 origin-top-left [transform:translate(var(--tx),var(--ty))_scale(var(--s))] print:[--s:1]! print:[--tx:0%]! print:[--ty:0%]!',
            glide && 'motion-safe:transition-transform motion-safe:duration-150',
          )}
          style={{ '--s': view.s, '--tx': `${view.tx * 100}%`, '--ty': `${view.ty * 100}%` } as CSSProperties}
        >
          {children}
        </div>
        <div className="pointer-events-none absolute inset-0">{overlay}</div>
        {ui !== 'none' && (
          <div
            data-zoom-ui
            role="toolbar"
            aria-label="Map zoom"
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'absolute top-2 right-2 z-30 flex items-center overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-sm print:hidden',
              ui === 'hover' && 'opacity-0 transition-opacity focus-within:opacity-100 group-hover/map:opacity-100',
            )}
          >
            <button type="button" aria-label="Zoom out" disabled={view.s <= 1} onClick={() => zoomAt(1 / 1.5, 0.5, 0.5, true)} className={btn}>
              <Minus aria-hidden className="size-3.5" />
            </button>
            <button type="button" aria-label={view.s > 1 ? 'Reset zoom' : 'Zoom is at 1 times'} disabled={view.s <= 1} onClick={reset} className={cn(btn, 'w-9 text-[12px] leading-4 tabular-nums')}>
              {Number(view.s.toFixed(1))}×
            </button>
            <button type="button" aria-label="Zoom in" disabled={view.s >= MAX_ZOOM} onClick={() => zoomAt(1.5, 0.5, 0.5, true)} className={btn}>
              <Plus aria-hidden className="size-3.5" />
            </button>
            {canFull && (
              <button
                type="button"
                aria-label={full ? 'Leave full screen' : 'Full screen'}
                onClick={() => (full ? document.exitFullscreen() : wrap.current?.requestFullscreen())}
                className={cn(btn, 'border-l border-border')}
              >
                {full ? <Minimize2 aria-hidden className="size-3.5" /> : <Maximize2 aria-hidden className="size-3.5" />}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/** A tooltip at a screen point (fractions of the frame, from `toScreen`): opens to the right, flips left, and is held inside the frame. Put it in `overlay`. */
export function MapTip({ fx, fy, children, className }: { fx: number; fy: number; children: ReactNode; className?: string }) {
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
    <div ref={ref} role="status" className={cn('absolute z-20 w-max max-w-[min(220px,calc(100%-8px))] rounded-md border border-border bg-popover px-3 py-2 text-label text-popover-foreground shadow-md', className)} style={{ left: at?.l ?? 0, top: at?.t ?? 0, visibility: at ? 'visible' : 'hidden' }}>
      {children}
    </div>
  )
}
