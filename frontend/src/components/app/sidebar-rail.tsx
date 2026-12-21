import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Tooltip } from 'radix-ui'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactElement } from 'react'
import { create } from 'zustand'

export const RAIL = 64
const WIDE = { min: 208, max: 360, start: 252 }
// below this width a drag folds the sidebar to the rail
const FOLD_AT = 150

const saved = (key: string) => globalThis.localStorage?.getItem(key)
const keep = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // private mode: the choice lasts for this visit
  }
}
const clampWide = (w: number) => Math.round(Math.min(WIDE.max, Math.max(WIDE.min, w)))

type RailState = {
  rail: boolean
  width: number
  toggle: () => void
  resize: (px: number) => void
}

export const useRail = create<RailState>((set, get) => ({
  rail: saved('rail') === '1',
  width: clampWide(Number(saved('sidebar-width')) || WIDE.start),
  toggle: () => {
    const rail = !get().rail
    keep('rail', rail ? '1' : '0')
    set({ rail })
  },
  resize: (px) => {
    const rail = px < FOLD_AT
    const width = rail ? get().width : clampWide(px)
    keep('rail', rail ? '1' : '0')
    keep('sidebar-width', String(width))
    set({ rail, width })
  },
}))

// the sidebar's right edge: drag it, or focus it and use the arrow keys, to set the width
export function ResizeEdge() {
  const { rail, width, resize, toggle } = useRail()
  const shown = rail ? RAIL : width
  const drag = (down: ReactPointerEvent<HTMLDivElement>) => {
    if (down.button !== 0) return
    down.preventDefault()
    const edge = down.currentTarget
    const side = edge.closest('aside')
    side?.setAttribute('data-dragging', '')
    const before = useRail.getState().width
    const move = (e: PointerEvent) => resize(e.clientX)
    edge.setPointerCapture(down.pointerId)
    edge.addEventListener('pointermove', move)
    edge.addEventListener(
      'lostpointercapture',
      () => {
        edge.removeEventListener('pointermove', move)
        side?.removeAttribute('data-dragging')
        // folded by the drag: unfolding brings back the width it had before
        if (useRail.getState().rail) {
          keep('sidebar-width', String(before))
          useRail.setState({ width: before })
        }
      },
      { once: true },
    )
  }
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 48 : 16
    if (e.key === 'ArrowLeft') resize(rail ? RAIL : width - step)
    else if (e.key === 'ArrowRight') resize(rail ? WIDE.min : width + step)
    else if (e.key === 'Enter') toggle()
    else return
    e.preventDefault()
  }
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Sidebar width"
      aria-valuenow={shown}
      aria-valuemin={RAIL}
      aria-valuemax={WIDE.max}
      tabIndex={0}
      onPointerDown={drag}
      onKeyDown={keys}
      onDoubleClick={toggle}
      className="group/edge absolute inset-y-0 right-0 z-10 w-2 cursor-col-resize touch-none outline-none"
    >
      <span className="absolute inset-y-0 right-0 w-0.5 bg-transparent transition-colors group-hover/edge:bg-brand group-focus-visible/edge:bg-brand group-active/edge:bg-brand" />
    </div>
  )
}

// in the rail the labels are hidden, so each icon names itself on hover and focus
export function RailTip({
  on,
  tip,
  children,
}: {
  on: boolean
  tip: string
  children: ReactElement
}) {
  if (!on) return children
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="right"
          sideOffset={12}
          className="z-50 rounded-md border border-border bg-popover px-2.5 py-1.5 font-label text-label text-popover-foreground shadow-3"
        >
          {tip}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

export function RailToggle() {
  const { rail, toggle } = useRail()
  const Icon = rail ? PanelLeftOpen : PanelLeftClose
  const label = rail ? 'Expand sidebar' : 'Collapse sidebar'
  return (
    <RailTip on={rail} tip={label}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={!rail}
        onClick={toggle}
        className="tap grid size-8 shrink-0 place-items-center rounded-md text-faint hover:bg-accent-tint hover:text-foreground"
      >
        <Icon aria-hidden className="size-4" />
      </button>
    </RailTip>
  )
}
