import { SlidersHorizontal, X } from 'lucide-react'
import { Popover } from 'radix-ui'
import type { ReactNode, RefObject } from 'react'
import { leave } from '@/lib/app/leave'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Portal, chip } from './filter-portal'

type TriggerProps = { count: number }

function TriggerLabel({ count }: TriggerProps) {
  return (
    <>
      <SlidersHorizontal aria-hidden className="size-3.5" />
      Filters <span className="inline-block min-w-[2ch] text-left">{count}</span>
    </>
  )
}

type AllFiltersProps = {
  narrow: boolean
  count: number
  onOpenDialog: () => void
  children: ReactNode
}

export function AllFilters({ narrow, count, onOpenDialog, children }: AllFiltersProps) {
  if (narrow)
    return (
      <button
        type="button"
        data-all
        onClick={onOpenDialog}
        className={cn(chip(count > 0), 'shrink-0 whitespace-nowrap')}
      >
        <TriggerLabel count={count} />
      </button>
    )
  return (
    <Popover.Root>
      <Popover.Trigger data-all className={cn(chip(false), 'shrink-0 whitespace-nowrap')}>
        <TriggerLabel count={count} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          aria-label="All filters"
          className="pop-in z-50 max-h-[75svh] w-max max-w-[94vw] overflow-y-auto rounded-lg border border-border bg-popover p-4 text-foreground shadow-3"
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

type ClearAllProps = { list: RefObject<HTMLUListElement | null>; onClear: () => void }

export function ClearAll({ list, onClear }: ClearAllProps) {
  return (
    <Button
      onClick={(e) => {
        const section = e.currentTarget.closest('section')
        leave(
          [
            e.currentTarget,
            ...[...(list.current?.querySelectorAll('li[data-leaves]') ?? [])].reverse(),
          ],
          () => {
            onClear()
            section?.querySelector<HTMLElement>('[data-all]')?.focus()
          },
        )
      }}
      variant="link"
      className="soft-in shrink-0 whitespace-nowrap text-label text-brand-2 underline-offset-4 hover:underline"
    >
      Clear all
    </Button>
  )
}

type FilterDialogProps = {
  dialog: HTMLDialogElement | null
  setDialog: (el: HTMLDialogElement | null) => void
  shut: () => void
  doneText: string
  children: ReactNode
}

export function FilterDialog({ dialog, setDialog, shut, doneText, children }: FilterDialogProps) {
  return (
    <dialog
      ref={setDialog}
      aria-label="Filters"
      onClick={(e) => e.target === dialog && shut()}
      onCancel={(e) => {
        e.preventDefault()
        shut()
      }}
      className="pop-in m-0 mt-auto max-h-[85svh] w-full max-w-none overflow-y-auto rounded-t-xl border border-border bg-popover shadow-3 p-4 text-foreground backdrop:bg-black/50"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-section font-semibold">Filters</h2>
        <Button aria-label="Close" onClick={shut} variant="ghost" size="icon">
          <X className="size-4" />
        </Button>
      </div>
      <Portal.Provider value={dialog ?? undefined}>{children}</Portal.Provider>
      <Button onClick={shut} className="mt-4 w-full px-3 py-2 text-label font-medium">
        {doneText}
      </Button>
    </dialog>
  )
}
