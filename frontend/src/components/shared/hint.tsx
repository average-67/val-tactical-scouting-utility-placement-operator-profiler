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

export const OPEN_DELAY_MS = 300
export const CLOSE_DELAY_MS = 150

export const bubbleClass =
  'z-50 max-w-[min(320px,calc(100vw-24px))] rounded-md border border-border bg-popover px-3 py-2 text-label text-popover-foreground shadow-3 animate-in fade-in-0'

const place = { align: 'center', sideOffset: 6, collisionPadding: 12 } as const

type HintProps = {
  tip: ReactNode
  children: ReactNode
  side?: 'top' | 'right'
}

export function Hint({ tip, children, side = 'top' }: HintProps) {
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
        <button
          type="button"
          aria-describedby={tipId}
          onClick={(e) => hovered.current && e.preventDefault()}
          onPointerEnter={hover(true)}
          onPointerLeave={hover(false)}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && setOpen(true)}
          onBlur={() => setOpen(false)}
          className="rounded-sm text-left max-md:inline-flex max-md:min-h-11 max-md:items-center focus-visible:outline-2 focus-visible:outline-ring"
        >
          {children}
        </button>
      </Popover.Trigger>
      <span id={tipId} className="sr-only">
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
          className={bubbleClass}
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

type TipProps = { tip?: ReactNode; children: ReactElement }

export function Tip({ tip, children }: TipProps) {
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
          <Tooltip.Content side="top" {...place} className={bubbleClass}>
            {tip}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  )
}
