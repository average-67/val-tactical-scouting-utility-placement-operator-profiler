import { Info } from 'lucide-react'
import { Popover, Slot } from 'radix-ui'
import {
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useId,
  useRef,
  useState,
} from 'react'
import { grown } from '@/lib/app/grow'
import { OPEN_DELAY_MS } from '@/lib/app/tips/tip-events'
import { tipOn } from '@/lib/app/tips/tips'
import type { TipData } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { TIP_SURFACE } from './tip-body'

const CLOSE_DELAY_MS = 150

const bubbleClass = cn(
  TIP_SURFACE,
  'z-50 rounded-md p-3 whitespace-pre-line motion-safe:animate-in motion-safe:fade-in-0',
  'max-h-(--radix-popover-content-available-height) max-w-[min(calc(20rem*var(--fs,1)),var(--radix-popover-content-available-width))] overflow-y-auto',
  'data-[side=top]:slide-in-from-bottom-1 data-[side=bottom]:slide-in-from-top-1 data-[side=right]:slide-in-from-left-1',
)

type HintProps = {
  tip: ReactNode
  children: ReactNode
  side?: 'top' | 'right'
  wide?: boolean
  plain?: boolean
}

export function Hint({ tip, children, side = 'top', wide, plain }: HintProps) {
  const narrow = !!globalThis.matchMedia?.('(max-width: 1023px)').matches
  const [open, setOpen] = useState(false)
  const tipId = useId()
  const hovered = useRef(false)
  const timer = useRef<number>(undefined)
  const hover = (on: boolean) => (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    hovered.current = on
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(on), on ? OPEN_DELAY_MS : CLOSE_DELAY_MS)
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <span
          role="button"
          tabIndex={0}
          aria-describedby={tipId}
          onClick={(e) => hovered.current && e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return
            e.preventDefault()
            e.currentTarget.click()
          }}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && setOpen(true)}
          onBlur={() => setOpen(false)}
          className={cn(
            'rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring',
            plain
              ? 'relative pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-2.5'
              : [
                  wide
                    ? 'block pointer-coarse:min-h-10'
                    : 'inline-flex min-h-6 items-center pointer-coarse:min-h-11',
                ],
          )}
        >
          {children}
          <Info
            aria-hidden
            className="ml-1 inline size-3.5 shrink-0 align-[-0.125em] text-faint in-[[role=button]:hover]:text-foreground print:hidden"
          />
        </span>
      </Popover.Trigger>
      <span id={tipId} hidden>
        {tip}
      </span>
      <Popover.Portal>
        <Popover.Content
          side={narrow ? 'top' : side}
          sideOffset={6 * grown()}
          collisionPadding={12 * grown()}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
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

type TipProps = { tip?: TipData; children: ReactElement }

export const Tip = ({ tip, children }: TipProps) =>
  tip ? <Slot.Root {...tipOn(tip)}>{children}</Slot.Root> : children
