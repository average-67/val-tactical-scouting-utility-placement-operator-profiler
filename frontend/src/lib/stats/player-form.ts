import type { EventFights } from '@/api/generated'
import { ChartKind, type TipCard } from './tip'
import { joinSmall, type TrendPoint } from './trend'

export const LOWEST_KD = 0.5

export const LOWEST_ADR = 80

type KdPoint = TrendPoint & Pick<EventFights, 'kills' | 'deaths'>

export const wonByEvent = (events: EventFights[]) =>
  joinSmall(
    events.map(({ event, won }) => ({ name: event, share: won })),
    () => ({}),
  )

export const adrByEvent = (events: EventFights[]) =>
  joinSmall(
    events
      .filter((e) => e.rounds > 0)
      .map(({ event, damage, rounds }) => ({
        name: event,
        share: { count: damage, total: rounds },
      })),
    () => ({}),
  ).map((e) => ({ name: e.name, rounds: e.share.total, adr: e.share.count / e.share.total }))

export const kdByEvent = (events: EventFights[]) =>
  joinSmall<KdPoint>(
    events.map(({ event, won, kills, deaths }) => ({ name: event, share: won, kills, deaths })),
    (a, b) => ({ kills: a.kills + b.kills, deaths: a.deaths + b.deaths }),
  ).map((e) => ({ name: e.name, maps: e.share.total, kd: e.kills / Math.max(e.deaths, 1) }))

type Points = { name: string; value: number; text: string }[]

export const withLine = (card: TipCard, points: Points): TipCard =>
  points.length === 0
    ? card
    : { ...card, chart: { kind: ChartKind.line, at: points.length - 1, points } }

export const kdPoints = (events: ReturnType<typeof kdByEvent>): Points =>
  events.map((e) => ({ name: e.name, value: e.kd, text: `${e.kd.toFixed(2)}, ${e.maps} maps` }))

export const adrPoints = (events: ReturnType<typeof adrByEvent>): Points =>
  events.map((e) => ({
    name: e.name,
    value: e.adr,
    text: `${Math.round(e.adr)}, ${e.rounds} rounds`,
  }))
