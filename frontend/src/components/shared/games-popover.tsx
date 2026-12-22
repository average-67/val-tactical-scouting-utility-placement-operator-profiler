import { Popover } from 'radix-ui'
import { type PointerEvent, type ReactNode, useRef, useState } from 'react'
import { GamesBoard } from '@/components/shared/games-board'
import { bubbleClass, CLOSE_DELAY_MS, OPEN_DELAY_MS } from '@/components/shared/hint'
import { Skeleton } from '@/components/ui/skeleton'
import type { GameItem } from '@/lib/text/game-items'

type GamesPopoverProps = {
  children: ReactNode
  items?: GameItem[]
  load?: () => Promise<GameItem[]>
  title?: string
}

export function GamesPopover({ children, items, load, title = 'Games' }: GamesPopoverProps) {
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
      setFailed(false)
      load().then(setLoaded, () => {
        asked.current = false
        setFailed(true)
      })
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
          className={`${bubbleClass} max-h-[min(26rem,var(--radix-popover-content-available-height))] w-[min(30rem,calc(100vw-24px))] max-w-none overflow-y-auto`}
        >
          <p className="mb-1 text-label text-muted-foreground">{title}</p>
          {failed ? (
            <p>Could not load the list</p>
          ) : !list ? (
            <Skeleton role="status" aria-label="Loading" className="h-40" />
          ) : list.length === 0 ? (
            <p>none in this window</p>
          ) : (
            <GamesBoard items={list} />
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
