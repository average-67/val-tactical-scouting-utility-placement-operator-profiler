import type { ReactNode } from 'react'
import { APP } from '@/lib/game/app'
import { capitalise } from '@/lib/text/format'
import {
  countText,
  GREY_UNDER,
  leagueOf,
  percentText,
  type Share,
  wholePercent,
  xOfN,
} from './shapes'

export type TipRow = {
  name: string
  value?: string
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
      at?: number
    }
  | {
      kind: typeof ChartKind.line
      points: TipPoint[]
      league?: (number | null)[]
      at: number
      top?: number
    }

export type TipStrip = { name: string; icons: { name: string; icon: ReactNode }[] }

export type TipLeague = { who?: string; value?: string; count?: string }

export type TipCard = {
  title: string
  sub?: string
  picture?: ReactNode
  keys?: string
  look?: string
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
}

export type TipData = string | TipCard

export function isLabel(tip: TipData) {
  if (typeof tip === 'string') return !tip.includes('\n')
  const { sub, value, league, count, chart, rows, total, strips, foot, quiet } = tip
  if (value || league || count || chart || total) return false
  return !rows?.length && !strips?.length && !foot?.length && (!sub || !!quiet)
}

function chartRows(chart?: TipChart): TipRow[] {
  if (!chart || chart.kind === ChartKind.line) return []
  if (chart.kind !== ChartKind.bars) return chart.parts
  return chart.bars.flatMap((bar) => (bar.name ? [{ ...bar, name: bar.name }] : []))
}

export const rowsOf = ({ chart, rows = [] }: TipCard): TipRow[] => [...chartRows(chart), ...rows]

function fewLine({ few, unit = APP.unit, ...card }: TipCard) {
  if (few) return `Fewer than ${GREY_UNDER} ${unit}`
  const bars = card.chart?.kind === ChartKind.bars ? card.chart.bars : []
  const faded = [...rowsOf(card), ...bars].flatMap((r) => (r.few ? (r.unit ?? unit) : []))
  if (!faded.length) return undefined
  return `Faded: fewer than ${GREY_UNDER} ${[...new Set(faded)].join(' or ')}`
}

export function footOf(card: TipCard): string[] {
  const few = fewLine(card)
  return few ? [few, ...(card.foot ?? [])] : (card.foot ?? [])
}

const listed = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(', ')

const rowText = ({ name, value, note, few }: TipRow) => {
  const said = listed(value, note, few ? `fewer than ${GREY_UNDER}` : undefined)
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
    ...footOf(tip),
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

type Line = string | false | null | undefined

export const tip = (title: string, ...lines: Line[]) => [title, ...lines.filter(Boolean)].join('\n')

export const fewNote = (cases: number) => (cases < GREY_UNDER ? `, fewer than ${GREY_UNDER}` : '')

export const gamesLine = (s: Share, unit?: string) =>
  s.total === 0
    ? 'None in this window'
    : `${listed(percentText(s), xOfN(s, unit))}${fewNote(s.total)}`

type League = Share | number | null

const besideLine = (who: string, ...said: (string | undefined)[]) =>
  `${capitalise(who)}: ${listed(...said)}`

export const pointsLine = (_own: number, other: number, who: string, games?: string) =>
  besideLine(who, wholePercent(other), games)

export function againstLine(
  _own: Share,
  league?: League,
  name = 'the league',
  unit: string = APP.unit,
) {
  const at = leagueOf(league)
  if (at === undefined) return undefined
  const games = typeof league === 'object' && league ? `${countText(league.total)} ${unit}` : ''
  return besideLine(name === 'league' ? 'the league' : name, wholePercent(at), games)
}

export const gapLine = (
  _own: number,
  league: number | null | undefined,
  fmt: (v: number) => string,
  name = 'the league',
) => (league == null ? undefined : besideLine(name, fmt(league)))

export const shareTip = (title: string, s: Share, league?: League, unit?: string) =>
  tip(title, gamesLine(s, unit), againstLine(s, league, undefined, unit))
