import { SlidersHorizontal, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { leave } from '@/lib/app/motion/leave'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Portal, chip } from './filter-portal'

type AllFiltersProps = { count: number; onOpenDialog: () => void }

export const AllFilters = ({ count, onOpenDialog }: AllFiltersProps) => (
  <button
    type="button"
    data-chip
    onClick={onOpenDialog}
    className={cn(chip(count > 0), 'shrink-0 whitespace-nowrap')}
  >
    <SlidersHorizontal aria-hidden className="size-3.5" />
    Filters <span className="inline-block min-w-[2ch] text-left">{count}</span>
  </button>
)

type ClearAllProps = { onClear: () => void }

export const ClearAll = ({ onClear }: ClearAllProps) => (
  <button
    type="button"
    onClick={(e) => {
      const section = e.currentTarget.closest('section')
      leave([e.currentTarget], () => {
        onClear()
        section?.querySelector<HTMLElement>('[data-chip]')?.focus()
      })
    }}
    className={cn(chip(false), 'shrink-0 whitespace-nowrap')}
  >
    Clear all
  </button>
)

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
      data-tip-theme="neutral"
      onClick={(e) => e.target === dialog && shut()}
      onCancel={(e) => {
        e.preventDefault()
        shut()
      }}
      className="pop-in m-0 mt-auto max-h-[85svh] w-full max-w-none overflow-y-auto rounded-t-xl border border-border bg-popover shadow-3 p-4 text-foreground backdrop:bg-black/50"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg leading-6 font-bold">Filters</h2>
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
