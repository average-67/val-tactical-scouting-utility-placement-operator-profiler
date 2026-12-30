import type { ReactNode } from 'react'
import { APP } from '@/lib/game/app'
import { capitalise } from '@/lib/text/format'
import {
  countText,
  fraction,
  isSmall,
  leagueOf,
  pct,
  percentText,
  type Share,
  unitOf,
  wholePercent,
  xOfN,
} from './shapes'
import {
  ChartKind,
  gapWords,
  pointsGap,
  type TipBar,
  type TipCard,
  type TipData,
  type TipLeague,
  type TipPart,
  type TipPoint,
  type TipRow,
} from './tip'

type League = Share | number | null

type About = { sub?: string; picture?: ReactNode; hint?: string }

const footOfHint = (hint?: string) => hint?.split('\n') ?? []

const empty = (
  title: string,
  { sub, picture, hint }: About,
  { league, rows }: Partial<OtherSide> = {},
): TipCard => ({
  title,
  sub,
  picture,
  league,
  ...(rows?.length && { rows }),
  foot: ['None in this window', ...footOfHint(hint)],
})

type OtherSide = { who?: string; league?: TipLeague; rows: TipRow[] }

function otherSide(value: string, count?: string, against = 'league'): OtherSide {
  if (against === 'league') return { league: { value, count }, rows: [] }
  const name = capitalise(against.replace(/^the /, ''))
  return { who: against, rows: [{ name, value, note: count }] }
}

const sampleOf = (league: League | undefined, unit: string) =>
  typeof league === 'object' && league
    ? `${countText(league.total)} ${unitOf(league.total, unit)}`
    : undefined

type ShareOptions = About & {
  unit?: string
  league?: League
  against?: string
  look?: string
  rows?: TipRow[]
}

export function shareCard(title: string, share: Share, options: ShareOptions = {}): TipCard {
  const { unit = APP.unit, league, against, look, rows = [], sub, picture, hint } = options
  const at = leagueOf(league)
  const other =
    at === undefined ? undefined : otherSide(wholePercent(at), sampleOf(league, unit), against)
  const all = [...(other?.rows ?? []), ...rows]
  if (!share.total) return empty(title, options, { league: other?.league, rows: all })
  return {
    title,
    sub,
    picture,
    unit,
    value: percentText(share),
    league: other?.league,
    count: xOfN(share, unit),
    few: isSmall(share),
    ...(at !== undefined && {
      chart: { kind: ChartKind.bars, bars: [{ part: pct(share), line: at, look }] },
      gap: pointsGap(pct(share), at, other?.who),
    }),
    rows: all,
    foot: footOfHint(hint),
  }
}

const COUNT = /^([\d,]+)\/([\d,]+) (\D[^,]*)(?:,.*)?$/
const LEAGUE_TEXT = /^league (<)?(\d+)%$/
const UNDER_ONE = 0.4

const numberIn = (text: string) => Number(text.replaceAll(',', ''))

export function countTip(title: string, value: string, count: string, league?: unknown): TipData {
  const counted = COUNT.exec(count)
  const other = typeof league === 'string' ? LEAGUE_TEXT.exec(league) : null
  if (!counted || !other || !value.endsWith('%')) return count
  const [, own, total, noun] = counted
  const share = { count: numberIn(own!), total: numberIn(total!) }
  const unit = noun!.replace(/s?( won)?$/, 's$1')
  const at = other[1] ? UNDER_ONE : Number(other[2])
  return { ...shareCard(title, share, { unit, league: at }), count }
}

export type PairSide = { name: string; look?: string } & (
  | { share: Share }
  | { value: string; part: number; note?: string }
)

const SIDE_LOOKS = ['bg-chart-1', 'bg-chart-2', 'bg-chart-5']

function sideBar(side: PairSide, i: number, unit: string): TipBar {
  const { name, look = SIDE_LOOKS[i] } = side
  if (!('share' in side)) return { name, look, part: side.part, value: side.value, note: side.note }
  const { share } = side
  if (!share.total) return { name, look, part: 0, note: `no ${unit}` }
  return {
    name,
    look,
    part: pct(share),
    value: percentText(share),
    note: xOfN(share, unit),
    few: isSmall(share),
  }
}

type PairOptions = About & { unit?: string }

export function pairCard(title: string, sides: PairSide[], options: PairOptions = {}): TipCard {
  const { unit = APP.unit, sub, picture, hint } = options
  if (sides.every((s) => 'share' in s && !s.share.total)) return empty(title, options)
  return {
    title,
    sub,
    picture,
    unit,
    chart: {
      kind: ChartKind.bars,
      bars: sides.map((s, i) => sideBar(s, i, unit)),
    },
    foot: footOfHint(hint),
  }
}

const percentIn = (text: string) => (text.startsWith('<') ? 0 : parseFloat(text))

function amountGap(value: number, other: number, text: (v: number) => string, who?: string) {
  const [own, theirs] = [text(value), text(other)]
  if (own.endsWith('%')) return pointsGap(percentIn(own), percentIn(theirs), who)
  const shown = Number(own) - Number(theirs)
  const size = Math.abs(Number.isNaN(shown) ? value - other : shown)
  const by = own === theirs ? 0 : value - other
  return gapWords(by, text(size).replace(/^\+/, ''), who)
}

const ROOM = 1.25
const NO_BAR = /^[+−-]|\d:\d/

type ValueOptions = About & {
  text?: (value: number) => string
  league?: number | null
  against?: string
  unit?: string
  count?: string
  few?: boolean
  rows?: TipRow[]
}

export function valueCard(title: string, value: number, options: ValueOptions = {}): TipCard {
  const { text = countText, league, against, rows = [], sub, picture, hint } = options
  const own = text(value)
  const card = {
    title,
    sub,
    picture,
    unit: options.unit,
    value: own,
    count: options.count,
    few: options.few,
    foot: footOfHint(hint),
  }
  if (league === undefined || league === null) return { ...card, rows }
  const other = otherSide(text(league), undefined, against)
  const full = Math.max(value, league) * ROOM
  const drawn = value > 0 && league > 0 && !NO_BAR.test(own)
  const bar = { part: (100 * value) / full, line: (100 * league) / full }
  return {
    ...card,
    ...(drawn && { chart: { kind: ChartKind.bars, bars: [bar] } }),
    league: other.league,
    rows: [...other.rows, ...rows],
    gap: amountGap(value, league, text, other.who),
  }
}

const MOST_DONUT_PARTS = 4

type PartsOptions = About & {
  at?: number
  total?: number
  value?: string
  count?: string
  few?: boolean
  unit?: string
  league?: League
}

export function partsCard(title: string, parts: TipPart[], options: PartsOptions = {}): TipCard {
  const { at, value, count, few, unit = APP.unit, league, sub, picture, hint } = options
  const total = options.total ?? parts.reduce((sum, p) => sum + p.size, 0)
  const line = leagueOf(league)
  const beside =
    line === undefined ? undefined : { value: wholePercent(line), count: sampleOf(league, unit) }
  if (!total) return empty(title, options, { league: beside })
  const own = at === undefined ? undefined : parts[at]
  return {
    title,
    sub,
    picture,
    unit,
    value,
    league: beside,
    count,
    few,
    chart: {
      kind: parts.length > MOST_DONUT_PARTS ? ChartKind.stack : ChartKind.donut,
      parts,
      total,
      at,
    },
    gap: own && line !== undefined ? pointsGap((100 * own.size) / total, line) : undefined,
    foot: footOfHint(hint),
  }
}

type SumOptions = About & { count?: string; few?: boolean; unit?: string }

export function sumCard(
  title: string,
  rows: TipRow[],
  total: Omit<TipRow, 'name'>,
  options: SumOptions = {},
): TipCard {
  const { hint, ...about } = options
  if (!rows.length) return empty(title, options)
  return { title, ...about, rows, total: { name: 'Total', ...total }, foot: footOfHint(hint) }
}

type SeriesOptions = About & {
  league?: (number | null)[]
  against?: string
  text?: (value: number) => string
  count?: string
  unit?: string
  top?: number
}

export function seriesCard(
  title: string,
  points: TipPoint[],
  at: number,
  options: SeriesOptions = {},
): TipCard {
  const { league, against, text = countText, count, unit, top, sub, picture, hint } = options
  const point = points[at]!
  const theirs = league?.[at] ?? undefined
  const other = theirs === undefined ? undefined : otherSide(text(theirs), undefined, against)
  if (point.value === null && !points.some((p) => p.value !== null)) return empty(title, options)
  return {
    title,
    sub: sub ?? point.name,
    picture,
    unit,
    value: point.value === null ? undefined : point.text,
    league: other?.league,
    count,
    few: point.few,
    chart: { kind: ChartKind.line, points, league, at, top },
    rows: other?.rows,
    gap:
      theirs === undefined || point.value === null
        ? undefined
        : amountGap(point.value, theirs, text, other?.who),
    foot: [...(point.value === null ? ['None here'] : []), ...footOfHint(hint)],
  }
}

export const cardTitle = (name: string | undefined, label: ReactNode, key: string) =>
  name ?? (typeof label === 'string' ? label : key)

export const fractionNote = (share: Share) => (share.total ? fraction(share) : undefined)
