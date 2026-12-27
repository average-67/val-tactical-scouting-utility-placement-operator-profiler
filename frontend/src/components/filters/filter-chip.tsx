import { ChevronDown, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import { type ReactNode, useContext } from 'react'
import { cn } from '@/lib/utils'
import { Portal } from './filter-portal'

type FilterChipProps = {
  label: string
  text: string
  remove?: () => void
  children: ReactNode
  wide?: boolean
  idle?: boolean
}

export function FilterChip({ label, text, remove, children, wide, idle }: FilterChipProps) {
  const container = useContext(Portal)
  return (
    <li
      className={cn(
        'soft-in inline-flex shrink-0 items-stretch rounded-md border text-label transition-colors duration-150 hover:border-brand',
        'bg-card',
        idle ? 'border-input text-muted-foreground' : 'tinted border-brand',
      )}
    >
      <Popover.Root>
        <Popover.Trigger
          data-chip
          aria-label={`Edit ${label}: ${text}`}
          className={cn(
            'flex min-h-[30px] items-center gap-1.5 rounded-l-md px-2.5 py-1 hover:bg-accent-tint hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring',
            !remove && 'rounded-r-md',
          )}
        >
          <span className="max-w-[26rem] truncate">{text}</span>
          <ChevronDown aria-hidden className="size-3 text-faint" />
        </Popover.Trigger>
        <Popover.Portal container={container}>
          <Popover.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className={cn(
              'pop-in z-50 rounded-lg border border-border bg-popover p-3 text-foreground shadow-3',
              wide ? 'max-h-[75svh] w-max max-w-[94vw] overflow-y-auto' : 'w-[min(18rem,90vw)]',
            )}
          >
            {children}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {remove && (
        <button
          type="button"
          onClick={(e) => {
            const li = e.currentTarget.closest('li')
            remove()
            li?.querySelector<HTMLElement>('[data-chip]')?.focus()
          }}
          aria-label={`Reset ${label}`}
          className="grid min-w-6 place-items-center rounded-r-md border-l border-brand/40 px-1 hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X aria-hidden className="size-3 text-faint" />
        </button>
      )}
    </li>
  )
}
