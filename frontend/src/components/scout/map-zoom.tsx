import { type CSSProperties, type HTMLAttributes, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/** The view of a map, in fractions of the frame: a map point (u, v) sits at (u * s + tx, v * s + ty). */
export type ZoomView = { s: number; tx: number; ty: number }
/** A named place to zoom to: its centre in map units (0..1, u across, v down). */
export type MapArea = { name: string; u: number; v: number }
export const AREA_ZOOM = 2
const HOME: ZoomView = { s: 1, tx: 0, ty: 0 }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** The view that centres an area at AREA_ZOOM, held inside the map; no area, the whole map. */
export function viewOf(area?: MapArea): ZoomView {
  if (!area) return HOME
  const s = AREA_ZOOM
  return { s, tx: clamp(0.5 - area.u * s, 1 - s, 0), ty: clamp(0.5 - area.v * s, 1 - s, 0) }
}

/** Counter-scale for a mark inside the zoomed layer: it keeps its screen size while the map grows. Spread into `style`. */
export const KEEP_SIZE: CSSProperties = { scale: 'calc(1 / var(--s, 1))' }

/** Zoom by named area. `shared` is a [name, set] pair from the page, so maps side by side zoom together. */
export function useMapZoom(areas: MapArea[] = [], shared?: [string | undefined, (name?: string) => void]) {
  const frame = useRef<HTMLDivElement>(null)
  const own = useState<string>()
  const [area, setArea] = shared ?? own
  const view = viewOf(areas.find((a) => a.name === area))
  const [detail, setDetail] = useState(1)
  // the heat canvas repaints at the settled zoom, after the glide
  useEffect(() => {
    const t = setTimeout(() => setDetail(view.s), 260)
    return () => clearTimeout(t)
  }, [view.s])
  return {
    frame,
    view,
    detail,
    areas,
    area: areas.some((a) => a.name === area) ? area : undefined,
    setArea,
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

/** "Whole map" and one button per named area; the pressed one is the view shown. */
export function AreaButtons({ zoom, className }: { zoom: Pick<MapZoom, 'areas' | 'area' | 'setArea'>; className?: string }) {
  if (zoom.areas.length === 0) return null
  const btn = (on: boolean) =>
    cn(
      'min-h-6 rounded-md border px-2.5 py-1 text-label transition-colors focus-visible:outline-2 focus-visible:outline-ring',
      on ? 'border-brand bg-accent-tint font-medium text-foreground' : 'border-border text-muted-foreground hover:border-input hover:text-foreground',
    )
  return (
    <div role="group" aria-label="Show an area" className={cn('mb-2 flex flex-wrap items-center gap-1 print:hidden', className)}>
      <button type="button" aria-pressed={!zoom.area} onClick={() => zoom.setArea(undefined)} className={btn(!zoom.area)}>
        Whole map
      </button>
      {zoom.areas.map((a) => (
        <button key={a.name} type="button" aria-pressed={zoom.area === a.name} onClick={() => zoom.setArea(zoom.area === a.name ? undefined : a.name)} className={btn(zoom.area === a.name)}>
          {a.name}
        </button>
      ))}
    </div>
  )
}

type Ui = 'always' | 'hover' | 'none'

/**
 * The square frame of a map. Children draw in the zoomed layer (map units, 0..1; give marks `KEEP_SIZE`); `overlay` draws in
 * screen space on top (labels, tooltips) and is never scaled. The area buttons above it zoom; `ui` other than 'always' (small maps) hides them.
 */
export function ZoomFrame({ zoom, label, ui = 'always', overlay, children, className, ...rest }: { zoom: MapZoom; label: string; ui?: Ui; overlay?: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  const { frame, view } = zoom
  return (
    <div>
      {ui === 'always' && <AreaButtons zoom={zoom} />}
      <div
        ref={frame}
        role="group"
        aria-label={`${label}. Zoom with the buttons above the map: Whole map or a named area.`}
        {...rest}
        className={cn('group/map relative isolate overflow-hidden', className)}
      >
        <div
          className="absolute inset-0 origin-top-left [transform:translate(var(--tx),var(--ty))_scale(var(--s))] motion-safe:transition-transform motion-safe:duration-250 print:[--s:1]! print:[--tx:0%]! print:[--ty:0%]!"
          style={{ '--s': view.s, '--tx': `${view.tx * 100}%`, '--ty': `${view.ty * 100}%` } as CSSProperties}
        >
          {children}
        </div>
        <div className="pointer-events-none absolute inset-0">{overlay}</div>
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
    <div ref={ref} role="status" className={cn('absolute z-20 w-max max-w-[min(220px,calc(100%-8px))] rounded-md border border-border bg-popover px-3 py-2 text-label text-popover-foreground shadow-3', className)} style={{ left: at?.l ?? 0, top: at?.t ?? 0, visibility: at ? 'visible' : 'hidden' }}>
      {children}
    </div>
  )
}
