import type { ReactNode } from 'react'
import { Tip } from '@/components/shared/tips/hint'
import { TableHead } from '@/components/ui/table'
import { useKept } from '@/hooks/screen/use-kept'
import { cn } from '@/lib/utils'

type Value<R> = (row: R, column: string) => number | undefined

export type Sort = { by: string; up: boolean; press: (column: string) => void }

export function useSort<R>(place: string, rows: R[], value: Value<R>, first: string) {
  const [by, setBy] = useKept(`${place} by`, first)
  const [up, setUp] = useKept(`${place} up`, false)
  const sort: Sort = {
    by,
    up,
    press: (column) => {
      setUp(column === by && !up)
      setBy(column)
    },
  }
  return {
    sort,
    rows: rows.toSorted((a, b) => {
      const [x, y] = [value(a, by), value(b, by)]
      if (x === undefined || y === undefined)
        return Number(x === undefined) - Number(y === undefined)
      return (up ? -1 : 1) * (y - x)
    }),
  }
}

type SortHeadProps = {
  sort: Sort
  column: string
  tip?: string
  className?: string
  children: ReactNode
}

export function SortHead({ sort, column, tip, className, children }: SortHeadProps) {
  const on = sort.by === column
  const turn = sort.up ? 'ascending' : 'descending'
  return (
    <TableHead className={className} aria-sort={on ? turn : undefined}>
      <Tip tip={tip}>
        <button
          type="button"
          aria-pressed={on}
          onClick={() => sort.press(column)}
          className={cn(
            'press cursor-pointer rounded-sm px-1 py-0.5 max-sm:min-h-11',
            on && 'text-accent-text',
          )}
        >
          {children}
          {on && (sort.up ? ' ↑' : ' ↓')}
        </button>
      </Tip>
    </TableHead>
  )
}
