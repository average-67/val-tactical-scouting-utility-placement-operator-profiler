import { Popover, Tooltip } from 'radix-ui'
import { type PointerEvent, type ReactNode, useId, useRef, useState } from 'react'

const CLOSE_DELAY_MS = 150

const bubbleClass =
  'z-50 max-w-[min(320px,calc(100vw-24px))] rounded-md border border-border bg-popover px-3 py-2 text-label text-popover-foreground shadow-3 data-[state=open]:animate-in data-[state=open]:fade-in-0'

export function Hint({ tip, children }: { tip: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const tipId = useId()
  const hovered = useRef(false)
  const closeTimer = useRef<number>(undefined)
  const hover = (on: boolean) => (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    hovered.current = on
    window.clearTimeout(closeTimer.current)
    if (on) setOpen(true)
    else closeTimer.current = window.setTimeout(() => setOpen(false), CLOSE_DELAY_MS)
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-describedby={tipId}
          onClick={(e) => hovered.current && e.preventDefault()}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && setOpen(true)}
          onBlur={() => setOpen(false)}
          className="cursor-help rounded-sm text-left max-md:inline-flex max-md:min-h-11 max-md:items-center underline decoration-faint decoration-dotted underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          {children}
        </button>
      </Popover.Trigger>
      <span id={tipId} className="sr-only">
        {tip}
      </span>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          className={bubbleClass}
        >
          {tip}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export function LinkHint({ tip, children }: { tip: ReactNode; children: ReactNode }) {
  return (
    <Tooltip.Provider delayDuration={200}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side="top"
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className={bubbleClass}
          >
            {tip}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  )
}
