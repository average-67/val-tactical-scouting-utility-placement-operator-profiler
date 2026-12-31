import { Fragment } from 'react'
import {
  ChartKind,
  footOf,
  isLabel,
  rowsOf,
  type TipCard,
  type TipData,
  type TipLeague,
  type TipRow,
  type TipStrip,
} from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { LeagueSign } from '@/components/shared/pictures/marks'
import { TipChartView } from './tip-chart'

export const TIP_SURFACE =
  'tip-surface w-max max-w-[min(calc(20rem*var(--fs,1)),calc(100vw-24px))] border border-line-strong bg-popover text-left font-sans text-label font-normal text-popover-foreground normal-case shadow-3'

type LabelProps = { card: TipCard }

const Label = ({ card: { title, sub, keys } }: LabelProps) => (
  <div className={cn(TIP_SURFACE, 'flex items-center gap-2 rounded-sm px-[9px] py-[5px]')}>
    <span className="min-w-0 font-medium break-words">
      {title}
      {sub && <span className="ml-1.5 font-normal text-muted-foreground">{sub}</span>}
    </span>
    {keys && (
      <kbd className="shrink-0 rounded-xs border border-input px-1.5 font-mono text-muted-foreground">
        {keys}
      </kbd>
    )}
  </div>
)

const LEAGUE = /(?:the )?league(?::? (?=[\d<+-])|$)/im

const withSign = (text?: string) =>
  text?.split(LEAGUE).map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <LeagueSign />}
      {part}
    </Fragment>
  ))

const Whose = ({ who }: TipLeague) => (who ? `${who} ` : <LeagueSign />)

function Head({ card: { title, sub, picture, value, league, count, few } }: LabelProps) {
  const theirs = league?.count && (
    <>
      <Whose {...league} />
      {league.count}
    </>
  )
  const samples = theirs ? [count, theirs] : [sub, count]
  return (
    <div className="flex items-start gap-2.5">
      {picture && (
        <span
          aria-hidden
          className="grid shrink-0 place-items-center empty:hidden *:max-h-9 *:max-w-18"
        >
          {picture}
        </span>
      )}
      <div className="min-w-0 flex-1 text-muted-foreground tabular-nums">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <span className="min-w-min flex-1 text-body font-semibold break-words text-popover-foreground">
            {title}
          </span>
          {(value || league?.value) && (
            <span className="flex flex-wrap items-baseline gap-x-2">
              {value && (
                <span
                  className={cn(
                    'font-label text-body font-bold whitespace-nowrap',
                    !few && 'text-popover-foreground',
                  )}
                >
                  {value}
                </span>
              )}
              {league?.value && (
                <span className="whitespace-nowrap">
                  <Whose {...league} />
                  {league.value}
                </span>
              )}
            </span>
          )}
        </div>
        {theirs && sub && <div>{sub}</div>}
        <div className="flex flex-wrap justify-between gap-x-4 empty:hidden">
          {samples.map((said, i) => said && <span key={i}>{said}</span>)}
        </div>
      </div>
    </div>
  )
}

type MarkProps = { row: TipRow; faded?: boolean }

function Mark({ row: { icon, look }, faded }: MarkProps) {
  return (
    <span
      className={cn('grid h-lh min-w-mark place-items-center self-start', faded && 'opacity-few')}
    >
      {icon ? (
        <span aria-hidden className="grid place-items-center *:max-h-5 *:max-w-5">
          {icon}
        </span>
      ) : (
        look && <span aria-hidden className={cn('size-mark rounded-[2px]', look)} />
      )}
    </span>
  )
}

type RowProps = { row: TipRow }

const Theirs = ({ row: { league } }: RowProps) =>
  league?.value && (
    <>
      <Whose {...league} />
      {league.value}
    </>
  )

type RowsProps = { rows: TipRow[]; total?: TipRow; few?: boolean }

function RowList({ rows, total, few }: RowsProps) {
  const marked = rows.some((r) => r.icon || r.look)
  const beside = rows.some((r) => r.value && r.league?.value)
  const noted = !!total?.note || rows.some((r) => r.note || r.league?.count)
  const columns = [
    marked && 'auto',
    'minmax(min-content,1fr)',
    'auto',
    beside && 'auto',
    noted && 'auto',
  ]
  return (
    <div
      className="grid min-w-0 grow items-baseline gap-x-2 gap-y-1 tabular-nums"
      style={{ gridTemplateColumns: columns.filter(Boolean).join(' ') }}
    >
      {rows.map((row, i) => (
        <div key={i} className="contents">
          {marked && <Mark row={row} faded={few || row.few} />}
          <span className="break-words text-pretty text-muted-foreground">{row.name}</span>
          <span
            className={cn(
              'text-right font-mono font-semibold whitespace-nowrap',
              row.few && 'text-muted-foreground',
            )}
          >
            {row.value ?? <Theirs row={row} />}
          </span>
          {beside && (
            <span className="whitespace-nowrap text-muted-foreground">
              {row.value && <Theirs row={row} />}
            </span>
          )}
          {noted && <span className="text-muted-foreground">{row.note ?? row.league?.count}</span>}
        </div>
      ))}
      {total && (
        <div className="col-span-full mt-0.5 grid grid-cols-subgrid items-baseline border-t border-border pt-1.5 font-medium">
          <span className={cn('break-words', marked && 'col-span-2')}>{total.name}</span>
          <span className="text-right font-mono font-semibold whitespace-nowrap">
            {total.value}
          </span>
          {beside && <span />}
          {noted && <span className="font-normal text-muted-foreground">{total.note}</span>}
        </div>
      )}
    </div>
  )
}

type StripProps = { strip: TipStrip }

const Strip = ({ strip: { name, icons } }: StripProps) => (
  <div>
    <span className="block text-muted-foreground">{name}</span>
    <span className="mt-1 flex flex-wrap gap-1">
      {icons.map((it) => (
        <span
          key={it.name}
          aria-hidden
          className="grid size-6 place-items-center overflow-hidden empty:hidden *:max-h-6 *:max-w-6"
        >
          {it.icon}
        </span>
      ))}
    </span>
  </div>
)

function Figures({ card }: LabelProps) {
  const { chart, few, total } = card
  const drawn = chart && (
    <div aria-hidden className={cn(few && 'opacity-few')}>
      <TipChartView chart={chart} />
    </div>
  )
  if (chart?.kind === ChartKind.donut)
    return (
      <>
        <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-2.5">
          {drawn}
          <RowList rows={chart.parts} total={total} few={few} />
        </div>
        {!!card.rows?.length && <RowList rows={card.rows} few={few} />}
      </>
    )
  const rows = rowsOf(card)
  return (
    <>
      {drawn}
      {(rows.length > 0 || total) && <RowList rows={rows} total={total} few={few} />}
    </>
  )
}

function Card({ card }: LabelProps) {
  const foot = footOf(card)
  const wide = card.chart || rowsOf(card).length > 0
  return (
    <div className={cn(TIP_SURFACE, 'flex flex-col gap-2.5 rounded-md p-3', wide && 'min-w-54')}>
      <Head card={card} />
      <Figures card={card} />
      {card.strips?.map((strip) => (
        <Strip key={strip.name} strip={strip} />
      ))}
      {foot.length > 0 && (
        <div className="border-t border-border pt-2">
          {foot.map((line) => (
            <p key={line} className="text-muted-foreground">
              {withSign(line)}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

type TipBodyProps = { tip: TipData }

export function TipBody({ tip }: TipBodyProps) {
  if (typeof tip === 'string')
    return (
      <div className={cn(TIP_SURFACE, 'rounded-sm px-[9px] py-[5px] font-medium')}>
        {withSign(tip)}
      </div>
    )
  return isLabel(tip) ? <Label card={tip} /> : <Card card={tip} />
}
