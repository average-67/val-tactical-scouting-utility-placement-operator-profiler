import { Minus, Plus } from 'lucide-react'
import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
} from 'react'
import {
  areaView,
  type MapArea,
  MOST_ZOOM,
  panBy,
  sameView,
  WHOLE_VIEW,
  ZOOM_STEP,
  zoomAt,
  type ZoomView,
} from '@/lib/map/zoom'
import { cn } from '@/lib/utils'

type SetView = (change: (view: ZoomView) => ZoomView) => void
type Spot = { x: number; y: number }

const WHEEL = 250
const STILL = 4

const middle = (spots: Spot[]): Spot => ({
  x: spots.reduce((sum, p) => sum + p.x, 0) / spots.length,
  y: spots.reduce((sum, p) => sum + p.y, 0) / spots.length,
})
const apart = ([a, b]: Spot[]) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0)

export function useZoomPan(frame: RefObject<HTMLElement | null>, zoomed: boolean, set: SetView) {
  const fingers = useRef(new Map<number, Spot>())
  const moved = useRef(0)
  const onWheel = useEffectEvent(set)
  useEffect(() => {
    const el = frame.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const at = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] as const
      onWheel((view) => zoomAt(view, Math.exp(-e.deltaY / WHEEL), ...at))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [frame])
  const up = (e: ReactPointerEvent) => void fingers.current.delete(e.pointerId)
  return {
    style: { touchAction: zoomed ? 'none' : 'pan-x pan-y' },
    onPointerDownCapture: (e: ReactPointerEvent) => {
      if (fingers.current.size === 0) moved.current = 0
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    },
    onPointerMoveCapture: (e: ReactPointerEvent) => {
      const known = fingers.current
      if (!known.has(e.pointerId) || !frame.current) return
      const before = [...known.values()]
      known.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const after = [...known.values()]
      const r = frame.current.getBoundingClientRect()
      const [from, to] = [middle(before), middle(after)]
      moved.current += Math.hypot(to.x - from.x, to.y - from.y)
      const grown = apart(before) > 0 ? apart(after) / apart(before) : 1
      if (grown === 1 && moved.current < STILL) return
      set((view) =>
        panBy(
          zoomAt(view, grown, (to.x - r.left) / r.width, (to.y - r.top) / r.height),
          (to.x - from.x) / r.width,
          (to.y - from.y) / r.height,
        ),
      )
    },
    onPointerUpCapture: up,
    onPointerCancelCapture: up,
    onPointerLeave: up,
    onClickCapture: (e: { stopPropagation: () => void }) => {
      if (zoomed && moved.current >= STILL) e.stopPropagation()
    },
  }
}

const BUTTON =
  'press grid h-8 min-w-8 place-items-center rounded-md text-label text-muted-foreground hover:bg-accent-tint hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40 pointer-coarse:h-11 pointer-coarse:min-w-11'

type ZoomBarProps = { areas: MapArea[]; view: ZoomView; set: SetView }

export const ZoomBar = ({ areas, view, set }: ZoomBarProps) => (
  <div
    role="group"
    aria-label="Zoom"
    className="mt-1.5 flex items-start justify-between gap-2 print:hidden"
  >
    <span className="flex flex-wrap gap-0.5">
      {[
        { name: 'Whole map', to: WHOLE_VIEW },
        ...areas.map((a) => ({ ...a, to: areaView(a) })),
      ].map(({ name, to }) => (
        <button
          key={name}
          type="button"
          aria-pressed={sameView(view, to)}
          onClick={() => set(() => to)}
          className={cn(
            BUTTON,
            'px-1.5 whitespace-nowrap aria-pressed:bg-secondary aria-pressed:text-foreground',
          )}
        >
          {name}
        </button>
      ))}
    </span>
    <span className="flex shrink-0 gap-0.5">
      <button
        type="button"
        aria-label="Zoom out"
        disabled={view.s <= 1}
        onClick={() => set((v) => zoomAt(v, 1 / ZOOM_STEP))}
        className={BUTTON}
      >
        <Minus aria-hidden className="size-4" />
      </button>
      <button
        type="button"
        aria-label="Zoom in"
        disabled={view.s >= MOST_ZOOM}
        onClick={() => set((v) => zoomAt(v, ZOOM_STEP))}
        className={BUTTON}
      >
        <Plus aria-hidden className="size-4" />
      </button>
    </span>
  </div>
)
