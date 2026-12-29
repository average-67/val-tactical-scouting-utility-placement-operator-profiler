import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/utils'

const LINE =
  'row-live grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-sm px-1.5 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-ring'
const LINE_WIDE =
  '@md:grid-cols-[minmax(0,var(--label,10rem))_minmax(0,1fr)_8.5rem] @md:gap-y-1 @md:py-1'

type RowsProps = {
  children: ReactNode
  label?: string
  stacked?: boolean
  named?: boolean
  labelWidth?: string
  className?: string
}

export const Rows = ({ children, label, stacked, named, labelWidth, className }: RowsProps) => (
  <div className={cn('@container -mx-1.5 min-w-0', className)}>
    <ul
      aria-label={label}
      className={cn('grid gap-1', named && !stacked && '@md:pt-3')}
      style={labelWidth ? ({ '--label': labelWidth } as CSSProperties) : undefined}
    >
      {children}
    </ul>
  </div>
)

type AgainstProps = { text: ReactNode; league?: string; sample?: ReactNode; few?: boolean }

export const Against = ({ text, league, sample, few }: AgainstProps) => (
  <span className={cn('block', few && 'text-muted-foreground')}>
    {text}
    {league && <span className="xn"> league {league}</span>}
    {sample && <span className="block text-caption text-muted-foreground">{sample}</span>}
  </span>
)

type RowProps = {
  label: ReactNode
  value: ReactNode
  children: ReactNode
  tip?: string
  icon?: ReactNode
  note?: ReactNode
  more?: ReactNode
  stacked?: boolean
  named?: boolean
  on?: boolean
  pressed?: boolean
  onHover?: (on: boolean) => void
  onPick?: () => void
}

export function Row({
  label,
  value,
  children,
  tip,
  icon,
  note,
  more,
  stacked,
  named,
  on,
  pressed = on,
  onHover,
  onPick,
}: RowProps) {
  const look = cn(LINE, !stacked && LINE_WIDE, on && 'bg-accent-tint')
  const cells = (
    <>
      <span className="flex min-w-0 items-center gap-2">
        {icon}
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-2">{label}</span>
          {note && <span className="block text-caption text-muted-foreground">{note}</span>}
        </span>
      </span>
      <span
        className={cn(
          'order-last col-span-2 min-w-0',
          named && 'mt-3.5',
          !stacked && '@md:order-none @md:col-span-1 @md:mt-0',
        )}
      >
        {children}
      </span>
      <span className="text-right whitespace-nowrap">{value}</span>
      {more && (
        <span className="order-1 col-span-full text-caption text-muted-foreground">{more}</span>
      )}
    </>
  )
  return (
    <li
      data-tip={onPick ? undefined : tip}
      tabIndex={tip && !onPick ? 0 : undefined}
      onMouseEnter={onHover && (() => onHover(true))}
      onMouseLeave={onHover && (() => onHover(false))}
      className={onPick ? undefined : look}
    >
      {onPick ? (
        <button
          type="button"
          data-tip={tip}
          aria-pressed={pressed}
          onClick={onPick}
          onFocus={onHover && (() => onHover(true))}
          onBlur={onHover && (() => onHover(false))}
          className={cn(
            look,
            'min-h-11 cursor-pointer sm:min-h-0',
            pressed && 'inset-ring-1 inset-ring-brand',
          )}
        >
          {cells}
        </button>
      ) : (
        cells
      )}
    </li>
  )
}
