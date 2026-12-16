import { Popover, Tooltip } from 'radix-ui'
import { type PointerEvent, type ReactNode, useId, useState } from 'react'

const bubbleClass =
  'z-50 max-w-[min(320px,calc(100vw-24px))] rounded-md border border-border bg-popover px-3 py-2 text-label text-popover-foreground shadow-3 data-[state=open]:animate-in data-[state=open]:fade-in-0'

export function Hint({ tip, children }: { tip: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const tipId = useId()
  const hover = (on: boolean) => (e: PointerEvent) => e.pointerType === 'mouse' && setOpen(on)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-describedby={tipId}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && setOpen(true)}
          onBlur={() => setOpen(false)}
          className="cursor-help rounded-sm text-left underline decoration-faint decoration-dotted underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-ring"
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
