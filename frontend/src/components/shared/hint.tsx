import { Popover, Tooltip } from 'radix-ui'
import {
  createContext,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useContext,
  useId,
  useRef,
  useState,
} from 'react'
import { cn } from '@/lib/utils'

export const OPEN_DELAY_MS = 300
const CLOSE_DELAY_MS = 150

const bubbleClass =
  'z-50 max-w-[min(320px,calc(100vw-24px))] rounded-md border border-border bg-popover px-3 py-2 text-label whitespace-pre-line text-popover-foreground shadow-3 animate-in fade-in-0'

export const bubbleOf = (tip: ReactNode) =>
  cn(bubbleClass, typeof tip === 'string' && tip.includes('\n') && 'first-line:font-semibold')

const place = { align: 'center', sideOffset: 6, collisionPadding: 12 } as const

type HintProps = {
  tip: ReactNode
  children: ReactNode
  side?: 'top' | 'right'
  wide?: boolean
  plain?: boolean
}

export function Hint({ tip, children, side = 'top', wide, plain }: HintProps) {
  const narrow = !!globalThis.matchMedia?.('(max-width: 639px)').matches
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
                  'underline decoration-dotted underline-offset-4',
                  wide
                    ? 'block pointer-coarse:min-h-10'
                    : 'inline-flex min-h-6 items-center pointer-coarse:min-h-11',
                ],
          )}
        >
          {children}
        </span>
      </Popover.Trigger>
      <span id={tipId} hidden>
        {tip}
      </span>
      <Popover.Portal>
        <Popover.Content
          side={narrow ? 'top' : side}
          {...place}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          className={bubbleOf(tip)}
        >
          {tip}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

const InTip = createContext(false)

const nearText = (el: HTMLElement | null) => {
  const near = el?.parentElement?.parentElement ?? el?.parentElement
  return (near?.innerText ?? near?.textContent ?? '').toLowerCase()
}

type TipProps = { tip?: ReactNode; children: ReactElement; side?: 'top' | 'bottom' }

export function Tip({ tip, children, side = 'top' }: TipProps) {
  const nested = useContext(InTip)
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  if (!tip || nested) return children
  const shownBeside = () =>
    typeof tip === 'string' && nearText(trigger.current).includes(tip.toLowerCase())
  return (
    <Tooltip.Provider delayDuration={OPEN_DELAY_MS}>
      <Tooltip.Root open={open} onOpenChange={(on) => setOpen(on && !shownBeside())}>
        <InTip.Provider value>
          <Tooltip.Trigger asChild ref={trigger}>
            {children}
          </Tooltip.Trigger>
        </InTip.Provider>
        <Tooltip.Portal>
          <Tooltip.Content side={side} {...place} className={bubbleOf(tip)}>
            {tip}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  )
}
