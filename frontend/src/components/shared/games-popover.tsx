import { Popover } from 'radix-ui'
import { type PointerEvent, type ReactNode, useRef, useState } from 'react'
import { bubbleClass, CLOSE_DELAY_MS, OPEN_DELAY_MS } from '@/components/shared/hint'
import type { GameItem } from '@/lib/text/game-items'

export type { GameItem }

export type GamesPopoverProps = {
  children: ReactNode
  items?: GameItem[]
  load?: () => Promise<GameItem[]>
  title?: string
  max?: number
}

// A count that opens the maps behind it on hover or focus; click pins it, Escape closes.
export function GamesPopover({
  children,
  items,
  load,
  title = 'Games',
  max = 12,
}: GamesPopoverProps) {
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [loaded, setLoaded] = useState<GameItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  const asked = useRef(false)
  const timer = useRef<number>(undefined)
  const list = items ?? loaded
  const show = (on: boolean) => {
    setOpen(on)
    if (!on) setPinned(false)
    if (on && !items && load && !asked.current) {
      asked.current = true
      load().then(setLoaded, () => setFailed(true))
    }
  }
  const hover = (on: boolean) => (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || pinned) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => show(on), on ? OPEN_DELAY_MS : CLOSE_DELAY_MS)
  }
  return (
    <Popover.Root open={open} onOpenChange={show}>
      <Popover.Trigger asChild>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            window.clearTimeout(timer.current)
            if (open && !pinned) setPinned(true)
            else if (open) show(false)
            else {
              show(true)
              setPinned(true)
            }
          }}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && show(true)}
          onBlur={() => !pinned && show(false)}
          className="rounded-sm underline decoration-dotted underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          {children}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={title}
          side="top"
          align="center"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          className={bubbleClass}
        >
          <p className="mb-1 text-label text-muted-foreground">{title}</p>
          {failed ? (
            <p>Could not load the list</p>
          ) : !list ? (
            <p>Loading</p>
          ) : list.length === 0 ? (
            <p>none in this window</p>
          ) : (
            <ul className="space-y-0.5">
              {list.slice(0, max).map((g) => (
                <li key={g.id}>{g.label}</li>
              ))}
              {list.length > max && (
                <li className="text-muted-foreground">and {list.length - max} more</li>
              )}
            </ul>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
