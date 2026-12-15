import { Info } from 'lucide-react'
import { Popover } from 'radix-ui'
import { type PointerEvent, type ReactNode, useState } from 'react'
import { cn } from '@/lib/utils'

export function Hint({
  label,
  children,
  className,
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const hover = (on: boolean) => (e: PointerEvent) => e.pointerType === 'mouse' && setOpen(on)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`About: ${label}`}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && setOpen(true)}
          onBlur={() => setOpen(false)}
          className={cn(
            'inline-grid size-6 shrink-0 place-items-center rounded-sm text-faint hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring',
            className,
          )}
        >
          <Info className="size-4" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          className="z-50 max-w-[min(320px,calc(100vw-24px))] rounded-md border border-border bg-popover px-3 py-2 text-label text-popover-foreground shadow-3 data-[state=open]:animate-in data-[state=open]:fade-in-0"
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
