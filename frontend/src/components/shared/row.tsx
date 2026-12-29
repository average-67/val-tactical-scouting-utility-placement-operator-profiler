import type { CSSProperties, ReactNode } from 'react'
import { useArrival } from '@/hooks/use-arrival'
import type { Go } from '@/lib/nav/go'
import { cn } from '@/lib/utils'
import { GoLink } from './go'

const LINE =
  'grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-sm px-1.5 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-ring'
const LINE_WIDE =
  '@md:grid-cols-[minmax(0,var(--label,10rem))_minmax(0,1fr)_8.5rem] @md:gap-y-1 @md:py-1'

type RowsProps = {
  children: ReactNode
  label?: string
  stacked?: boolean
  named?: boolean
  labelWidth?: string
}

export const Rows = ({ children, label, stacked, named, labelWidth }: RowsProps) => (
  <div className="@container fill -mx-1.5 min-w-0">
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

type CellsProps = {
  label: ReactNode
  value: ReactNode
  children: ReactNode
  icon?: ReactNode
  note?: ReactNode
  more?: ReactNode
  badge?: ReactNode
  stacked?: boolean
  named?: boolean
  link?: Go
}

function Cells(props: CellsProps) {
  const { label, value, children, icon, note, more, badge, stacked, named, link } = props
  return (
    <>
      <span className="flex min-w-0 items-center gap-2">
        {icon}
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-2">
            <GoLink go={link} whole>
              {label}
            </GoLink>
            {badge && <span className="relative z-2">{badge}</span>}
          </span>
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
}

const LIVE = 'row-live min-h-11 sm:min-h-0'

type RowProps = CellsProps & {
  tip?: string
  on?: boolean
  pressed?: boolean
  onHover?: (on: boolean) => void
  onPick?: () => void
  chosen?: boolean
}

export function Row({
  tip,
  on,
  pressed = on,
  onHover,
  onPick,
  chosen = false,
  ...cells
}: RowProps) {
  const at = useArrival<HTMLLIElement>(chosen)
  const { stacked, link } = cells
  const look = cn(LINE, !stacked && LINE_WIDE, on && 'bg-accent-tint', chosen && 'chosen')
  const enter = onHover && (() => onHover(true))
  const leave = onHover && (() => onHover(false))
  return (
    <li
      ref={at}
      aria-current={chosen || undefined}
      data-tip={onPick ? undefined : tip}
      tabIndex={tip && !onPick && !link ? 0 : undefined}
      onMouseEnter={enter}
      onMouseLeave={leave}
      className={onPick ? undefined : cn(look, link && ['relative', LIVE])}
    >
      {onPick ? (
        <button
          type="button"
          data-tip={tip}
          aria-pressed={pressed}
          onClick={onPick}
          onFocus={enter}
          onBlur={leave}
          className={cn(
            look,
            LIVE,
            'inset-ring-1',
            pressed ? 'inset-ring-brand' : 'inset-ring-border',
          )}
        >
          <Cells {...cells} />
        </button>
      ) : (
        <Cells {...cells} />
      )}
    </li>
  )
}
