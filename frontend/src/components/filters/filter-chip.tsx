import { ChevronDown, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import { type ReactNode, useContext, useState } from 'react'
import { cn } from '@/lib/utils'
import { Portal } from './filter-portal'

type FilterChipProps = {
  /** what it filters: "Map" */
  label: string
  /** what is picked, "All" when nothing is */
  text: string
  icon?: ReactNode
  remove?: () => void
  /** the choices; `done` closes them */
  children: (done: () => void) => ReactNode
  wide?: boolean
  disabled?: boolean
  /** the name stands beside the button already */
  bare?: boolean
}

/** The one filter button of the app: name, value, and a cross once something is picked. */
export function FilterChip({
  label,
  text,
  icon,
  remove,
  children,
  wide,
  disabled,
  bare,
}: FilterChipProps) {
  const container = useContext(Portal)
  const [open, setOpen] = useState(false)
  return (
    <span
      className={cn(
        'soft-in inline-flex min-h-8 max-w-full shrink-0 items-stretch rounded-md border bg-card text-label transition-colors duration-150 hover:border-brand',
        remove ? 'tinted border-brand' : 'border-input',
      )}
    >
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          data-chip
          disabled={disabled}
          aria-label={`Edit ${label.toLowerCase()}${text && `: ${text}`}`}
          className={cn(
            'tap flex min-w-0 items-center gap-1.5 rounded-l-md px-2.5 py-1 hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-60',
            !remove && 'rounded-r-md',
          )}
        >
          {!bare && <span className="text-muted-foreground">{label}</span>} {icon}
          {text && (
            <span className="max-w-[20rem] truncate font-medium text-foreground">{text}</span>
          )}
          <ChevronDown aria-hidden className="size-3 shrink-0 text-faint" />
        </Popover.Trigger>
        <Popover.Portal container={container}>
          <Popover.Content
            data-tip-theme="neutral"
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className={cn(
              'pop-in z-50 rounded-lg border border-border bg-popover text-foreground shadow-3',
              wide
                ? 'max-h-[75svh] w-max max-w-[94vw] overflow-y-auto p-3'
                : 'w-[min(18rem,90vw)] p-2',
            )}
          >
            {children(() => setOpen(false))}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {remove && (
        <button
          type="button"
          onClick={(e) => {
            const chip = e.currentTarget.parentElement
            remove()
            chip?.querySelector<HTMLElement>('[data-chip]')?.focus()
          }}
          aria-label={`Reset ${label.toLowerCase()}`}
          className="tap grid min-w-6 place-items-center rounded-r-md pointer-coarse:min-w-11 border-l border-brand/40 px-1 hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X aria-hidden className="size-3 text-faint" />
        </button>
      )}
    </span>
  )
}
