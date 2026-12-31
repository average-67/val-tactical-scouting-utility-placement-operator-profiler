import type { ReactNode } from 'react'
import { APP } from '@/lib/game/app'
import { GREY_UNDER } from './shapes'

export type TipLeague = { who?: string; value?: string; count?: string }

export type TipRow = {
  name: string
  value?: string
  league?: TipLeague
  note?: string
  unit?: string
  look?: string
  icon?: ReactNode
  few?: boolean
}

export const ChartKind = { bars: 'bars', stack: 'stack', line: 'line', donut: 'donut' } as const

export type TipBar = Partial<TipRow> & { part: number; line?: number }
export type TipPart = TipRow & { size: number }
export type TipPoint = { name: string; value: number | null; text: string; few?: boolean }

export type TipChart =
  | { kind: typeof ChartKind.bars; bars: TipBar[] }
  | {
      kind: typeof ChartKind.stack | typeof ChartKind.donut
      parts: TipPart[]
      total?: number
    }
  | {
      kind: typeof ChartKind.line
      points: TipPoint[]
      league?: (number | null)[]
      at: number
      top?: number
    }

export type TipStrip = { name: string; icons: { name: string; icon: ReactNode }[] }

export type TipCard = {
  title: string
  sub?: string
  picture?: ReactNode
  keys?: string
  quiet?: boolean
  value?: string
  league?: TipLeague
  count?: string
  few?: boolean
  unit?: string
  chart?: TipChart
  rows?: TipRow[]
  total?: TipRow
  strips?: TipStrip[]
  foot?: string[]
  parts?: TipRow[]
}

export type TipData = string | TipCard

export function isLabel(tip: TipData) {
  if (typeof tip === 'string') return true
  const { value, league, count, chart, rows, total, strips, foot } = tip
  if (value || league || count || chart || total) return false
  return !rows?.length && !strips?.length && !foot?.length
}

function chartRows(chart?: TipChart): TipRow[] {
  if (!chart || chart.kind === ChartKind.line) return []
  if (chart.kind !== ChartKind.bars) return chart.parts
  return chart.bars.flatMap((bar) => (bar.name ? [{ ...bar, name: bar.name }] : []))
}

export const rowsOf = ({ chart, rows = [] }: TipCard): TipRow[] => [...chartRows(chart), ...rows]

const fewLine = ({ few, unit = APP.unit }: TipCard) => few && `Fewer than ${GREY_UNDER} ${unit}`

function fadedLine({ unit = APP.unit, ...card }: TipCard) {
  const bars = card.chart?.kind === ChartKind.bars ? card.chart.bars : []
  const faded = [...rowsOf(card), ...bars].flatMap((r) => (r.few ? (r.unit ?? unit) : []))
  if (!faded.length) return undefined
  return `Faded: fewer than ${GREY_UNDER} ${[...new Set(faded)].join(' or ')}`
}

export function footOf(card: TipCard): string[] {
  const few = fewLine(card) || fadedLine(card)
  return few ? [few, ...(card.foot ?? [])] : (card.foot ?? [])
}

export const FEWER = `fewer than ${GREY_UNDER}`

export const listed = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(', ')

const rowText = ({ name, value, league, note, few }: TipRow) => {
  const theirs = league?.value && `${league.who ?? 'league'} ${league.value}`
  const said = listed(value, note, few && FEWER, theirs, league?.count)
  return said ? `${name}: ${said}` : name
}

export function tipText(tip: TipData) {
  if (typeof tip === 'string') return tip
  return [
    tip.title,
    tip.sub,
    tip.keys,
    listed(tip.value, tip.count),
    tip.league && `${tip.league.who ?? 'League'}: ${listed(tip.league.value, tip.league.count)}`,
    ...rowsOf(tip).map(rowText),
    tip.total && rowText(tip.total),
    ...(tip.strips ?? []).map((s) => `${s.name}: ${s.icons.map((i) => i.name).join(', ')}`),
    fewLine(tip),
    ...(tip.foot ?? []),
  ]
    .filter(Boolean)
    .join('\n')
}

function lineWords(points: TipPoint[]) {
  const known = points.filter((p): p is TipPoint & { value: number } => p.value !== null)
  if (!known.length) return undefined
  const high = known.reduce((a, p) => (p.value > a.value ? p : a))
  const low = known.reduce((a, p) => (p.value < a.value ? p : a))
  const said = (word: string, p: TipPoint) => `${word} ${p.name}: ${p.text}`
  return [
    said('First', known[0]!),
    said('last', known.at(-1)!),
    said('highest', high),
    said('lowest', low),
  ].join(', ')
}

export function tipWords(tip: TipData) {
  const chart = typeof tip === 'string' ? undefined : tip.chart
  const line = chart?.kind === ChartKind.line ? lineWords(chart.points) : undefined
  return line ? `${tipText(tip)}\n${line}` : tipText(tip)
}
