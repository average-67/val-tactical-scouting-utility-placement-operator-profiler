import {
  ChartKind,
  footOf,
  gapOf,
  isLabel,
  rowsOf,
  type TipCard,
  type TipData,
  type TipRow,
  type TipStrip,
} from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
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

const Head = ({ card: { title, sub, picture, value, count, few } }: LabelProps) => (
  <div className="flex flex-wrap items-start gap-x-2.5 gap-y-1">
    {picture && (
      <span
        aria-hidden
        className="grid shrink-0 place-items-center empty:hidden *:max-h-9 *:max-w-18"
      >
        {picture}
      </span>
    )}
    <span className="max-w-max min-w-0 grow basis-36">
      <span className="block text-body font-semibold break-words">{title}</span>
      {sub && <span className="block text-muted-foreground">{sub}</span>}
    </span>
    {(value || count) && (
      <span className="ml-auto text-right tabular-nums">
        {value && (
          <span
            className={cn(
              'block font-label text-kpi-sm font-bold whitespace-nowrap',
              few && 'text-muted-foreground',
            )}
          >
            {value}
          </span>
        )}
        {count && <span className="block whitespace-nowrap text-muted-foreground">{count}</span>}
      </span>
    )}
  </div>
)

type MarkProps = { row: TipRow; faded?: boolean }

function Mark({ row: { icon, league, look }, faded }: MarkProps) {
  return (
    <span
      className={cn('grid h-lh min-w-mark place-items-center self-start', faded && 'opacity-few')}
    >
      {icon ? (
        <span aria-hidden className="grid place-items-center *:max-h-5 *:max-w-5">
          {icon}
        </span>
      ) : league ? (
        <span aria-hidden className="h-3.5 w-line bg-foreground" />
      ) : (
        look && <span aria-hidden className={cn('size-mark rounded-[2px]', look)} />
      )}
    </span>
  )
}

type RowsProps = { rows: TipRow[]; few?: boolean; at?: number }

function RowList({ rows, few, at }: RowsProps) {
  const marked = rows.some((r) => r.icon || r.league || r.look)
  const noted = rows.some((r) => r.note)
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
            <span className="text-right whitespace-nowrap text-muted-foreground">{row.note}</span>
          )}
        </div>
      ))}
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
  const { chart, few } = card
  const rows = rowsOf(card)
  const parts = chart && (chart.kind === ChartKind.stack || chart.kind === ChartKind.donut)
  const list = rows.length > 0 && (
    <RowList rows={rows} few={few} at={parts ? chart.at : undefined} />
  )
  const drawn = chart && (
    <div aria-hidden className={cn(few && 'opacity-few')}>
      <TipChartView chart={chart} />
    </div>
  )
  return chart?.kind === ChartKind.donut ? (
    <div className="flex items-center gap-3.5">
      {drawn}
      {list}
    </div>
  ) : (
    <>
      {drawn}
      {list}
    </>
  )
}

function Card({ card }: LabelProps) {
  const gap = gapOf(card)
  const foot = footOf(card)
  const wide = card.chart || rowsOf(card).length > 0
  return (
    <div className={cn(TIP_SURFACE, 'flex flex-col gap-2.5 rounded-md p-3', wide && 'min-w-54')}>
      <Head card={card} />
      <Figures card={card} />
      {card.strips?.map((strip) => (
        <Strip key={strip.name} strip={strip} />
      ))}
      {(gap || foot.length > 0) && (
        <div className="border-t border-border pt-2">
          {gap && <p className="font-medium">{gap}</p>}
          {foot.map((line) => (
            <p key={line} className="text-muted-foreground">
              {line}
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
        {tip}
      </div>
    )
  return isLabel(tip) ? <Label card={tip} /> : <Card card={tip} />
}
