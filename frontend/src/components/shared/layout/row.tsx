import type { TipData } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips/tips'
import { Children, type CSSProperties, type ReactNode, useId } from 'react'
import { useArrival } from '@/hooks/screen/use-arrival'
import type { Go } from '@/lib/nav/go'
import { withLeague } from '@/components/shared/pictures/league'
import { cn } from '@/lib/utils'
import { GoLink } from './go'

const LINE =
  'grid w-full grid-cols-[minmax(min-content,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-sm px-1.5 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-ring'
const LINE_WIDE =
  '@md:grid-cols-[minmax(0,var(--label,10rem))_minmax(0,1fr)_8.5rem] @md:gap-y-1 @md:py-1'
const LINE_NOTED = 'grid-cols-[auto_minmax(min-content,1fr)_auto]'

type RowsProps = {
  children: ReactNode
  label?: string
  labelWidth?: string
  whole?: boolean
}

const FROM = 4
const HALVES =
  '@5xl:grid-flow-col @5xl:grid-cols-2 @5xl:grid-rows-[repeat(var(--rows),auto)] @5xl:gap-x-12'

export const Rows = ({ children, label, labelWidth, whole }: RowsProps) => (
  <div className="@container fill -mx-1.5 min-w-0">
    <ul
      aria-label={label}
      className={cn(
        'grid gap-1 has-[>li>button]:gap-2',
        !whole && Children.count(children) >= FROM && HALVES,
      )}
      style={
        {
          '--label': labelWidth,
          '--rows': Math.ceil(Children.count(children) / 2),
        } as CSSProperties
      }
    >
      {children}
    </ul>
  </div>
)

type AgainstProps = {
  text: ReactNode
  league?: string
  sample?: ReactNode
  few?: boolean
  big?: boolean
}

export const Against = ({ text, league, sample, few, big }: AgainstProps) => (
  <span className={cn('block', few && 'text-muted-foreground')}>
    <span className={cn('font-label font-bold tabular-nums', big ? 'text-section' : 'text-body')}>
      {text}
    </span>
    {league && (
      <span
        className={cn('xn ml-1', big ? 'text-mark [&_svg]:size-3' : 'text-mark [&_svg]:size-2.75')}
      >
        {' '}
        {withLeague(`league ${league}`)}
      </span>
    )}
    {sample && (
      <span className={cn('block text-caption text-muted-foreground', !few && 'count')}>
        {sample}
      </span>
    )}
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
  link?: Go
}

const noteUnder = ({ stacked, icon, note }: CellsProps) => !!(stacked && icon && note)

function Cells({ id, ...props }: CellsProps & { id?: string }) {
  const { label, value, children, icon, note, more, badge, stacked, link } = props
  const under = noteUnder(props)
  const name = (
    <span className="flex min-w-0 items-center gap-2">
      <GoLink go={link} whole>
        {label}
      </GoLink>
      {badge && <span className="relative z-2">{badge}</span>}
    </span>
  )
  const said = note && (
    <span
      className={cn(
        'block text-caption text-muted-foreground [&_a]:z-2',
        under && 'col-span-2 col-start-2 -mt-1.5',
      )}
    >
      {note}
    </span>
  )
  return (
    <span id={id} className="contents">
      {under ? (
        <>
          <span className="row-span-2 -mr-1 inline-flex">{icon}</span>
          {name}
        </>
      ) : (
        <span className="flex min-w-0 items-center gap-2">
          {icon}
          <span className="min-w-0">
            {name}
            {said}
          </span>
        </span>
      )}
      <span
        className={cn(
          'order-last col-span-full min-w-0',
          !stacked && '@md:order-none @md:col-span-1 @md:mt-0',
        )}
      >
        {children}
      </span>
      <span className={cn('text-right', !stacked && '@md:whitespace-nowrap')}>{value}</span>
      {under && said}
      {more && (
        <span className="order-1 col-span-full text-caption text-muted-foreground">{more}</span>
      )}
    </span>
  )
}

const SPLIT =
  'relative mt-3 before:absolute before:inset-x-1.5 before:-top-2 before:h-px before:bg-border'
const LIVE = 'row-live min-h-11 sm:min-h-0'
const PANEL = 'mx-1.5 w-auto rounded-md bg-raised px-3 py-2.5 hover:bg-accent-tint @md:py-2.5'

type RowProps = CellsProps & {
  tip?: TipData
  on?: boolean
  pressed?: boolean
  onHover?: (on: boolean) => void
  onPick?: () => void
  chosen?: boolean
  split?: boolean
}

export function Row({
  tip,
  on,
  pressed = on,
  onHover,
  onPick,
  chosen = false,
  split,
  ...cells
}: RowProps) {
  const at = useArrival<HTMLLIElement>(chosen)
  const id = useId()
  const { stacked, link } = cells
  const enter = onHover && (() => onHover(true))
  const leave = onHover && (() => onHover(false))
  return (
    <li
      aria-current={chosen || undefined}
      {...tipOn(onPick ? undefined : tip, at)}
      tabIndex={tip && !onPick && !link ? 0 : undefined}
      onMouseEnter={enter}
      onMouseLeave={leave}
      className={cn(
        LINE,
        noteUnder(cells) && LINE_NOTED,
        !stacked && LINE_WIDE,
        split && SPLIT,
        onPick && PANEL,
        on && 'bg-accent-tint',
        chosen && 'chosen',
        (link || onPick) && ['relative', LIVE],
      )}
    >
      {onPick && (
        <button
          type="button"
          aria-labelledby={id}
          {...tipOn(tip)}
          aria-pressed={pressed}
          onClick={onPick}
          onFocus={enter}
          onBlur={leave}
          className={cn(
            'absolute inset-0 z-1 rounded-md focus-visible:outline-2 focus-visible:outline-ring',
            pressed && 'inset-ring-1 inset-ring-brand',
          )}
        />
      )}
      <Cells {...cells} id={onPick && id} />
    </li>
  )
}
