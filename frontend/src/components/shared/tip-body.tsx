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
import { LeagueSign } from './marks'
import { TipChartView } from './tip-chart'

export const TIP_SURFACE =
  'tip-surface w-max max-w-[min(20rem,calc(100vw-24px))] border border-line-strong bg-popover text-left font-sans text-label font-normal text-popover-foreground normal-case shadow-3'

type LabelProps = { card: TipCard }

const Label = ({ card: { title, sub, picture, look, keys } }: LabelProps) => (
  <div className={cn(TIP_SURFACE, 'flex items-center gap-2 rounded-sm px-[9px] py-[5px]')}>
    {picture && (
      <span
        aria-hidden
        className="grid h-5 shrink-0 place-items-center overflow-hidden empty:hidden *:max-h-5"
      >
        {picture}
      </span>
    )}
    {look && <span className={cn('size-mark shrink-0 rounded-[2px]', look)} />}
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
        <div className="flex items-baseline justify-between gap-4">
          <span className="min-w-0 text-body font-semibold break-words text-popover-foreground">
            {title}
          </span>
          {(value || league?.value) && (
            <span className="shrink-0 whitespace-nowrap">
              {value && (
                <span
                  className={cn(
                    'font-label text-kpi-sm font-bold',
                    !few && 'text-popover-foreground',
                  )}
                >
                  {value}
                </span>
              )}
              {league?.value && (
                <span className={cn(value && 'ml-2')}>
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

type RowsProps = { rows: TipRow[]; total?: TipRow; few?: boolean; at?: number }

function RowList({ rows, total, few, at }: RowsProps) {
  const marked = rows.some((r) => r.icon || r.look)
  const noted = !!total?.note || rows.some((r) => r.note)
  const columns = [marked && 'auto', 'minmax(0,1fr)', 'auto', noted && 'auto']
  return (
    <div
      className="grid min-w-0 flex-1 items-baseline gap-x-2 gap-y-1 tabular-nums"
      style={{ gridTemplateColumns: columns.filter(Boolean).join(' ') }}
    >
      {rows.map((row, i) => (
        <div key={i} className="contents">
          {marked && <Mark row={row} faded={few || row.few} />}
          <span
            className={cn(
              'min-w-0 break-words',
              i === at ? 'font-semibold' : 'text-muted-foreground',
            )}
          >
            {row.name}
          </span>
          <span
            className={cn(
              'text-right font-mono font-semibold whitespace-nowrap',
              row.few && 'text-muted-foreground',
            )}
          >
            {row.value}
          </span>
          {noted && (
            <span className="whitespace-nowrap text-muted-foreground">{withSign(row.note)}</span>
          )}
        </div>
      ))}
      {total && (
        <div className="col-span-full mt-0.5 grid grid-cols-subgrid items-baseline border-t border-border pt-1.5 font-medium">
          <span className={cn('min-w-0 break-words', marked && 'col-span-2')}>{total.name}</span>
          <span className="text-right font-mono font-semibold whitespace-nowrap">
            {total.value}
          </span>
          {noted && (
            <span className="font-normal whitespace-nowrap text-muted-foreground">
              {total.note}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

const Strip = ({ strip: { name, icons } }: { strip: TipStrip }) => (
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
        <div className="flex items-center gap-3.5">
          {drawn}
          <RowList rows={chart.parts} total={total} few={few} at={chart.at} />
        </div>
        {!!card.rows?.length && <RowList rows={card.rows} few={few} />}
      </>
    )
  const rows = rowsOf(card)
  const at = chart?.kind === ChartKind.stack ? chart.at : undefined
  return (
    <>
      {drawn}
      {(rows.length > 0 || total) && <RowList rows={rows} total={total} few={few} at={at} />}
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

export function TipBody({ tip }: { tip: TipData }) {
  if (typeof tip === 'string')
    return (
      <div
        className={cn(
          TIP_SURFACE,
          isLabel(tip)
            ? 'rounded-sm px-[9px] py-[5px] font-medium'
            : 'rounded-md px-3 py-2 whitespace-pre-line first-line:font-semibold',
        )}
      >
        {withSign(tip)}
      </div>
    )
  return isLabel(tip) ? <Label card={tip} /> : <Card card={tip} />
}
