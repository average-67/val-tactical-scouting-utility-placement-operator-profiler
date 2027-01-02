import type { EventFights } from '@/api/generated'
import { ChartKind, type TipCard } from './tip'
import { joinSmall, type TrendPoint } from './trend'

export const LOWEST_KD = 0.5

type KdPoint = TrendPoint & Pick<EventFights, 'kills' | 'deaths'>

export const kdByEvent = (events: EventFights[]) =>
  joinSmall<KdPoint>(
    events.map(({ event, won, kills, deaths }) => ({ name: event, share: won, kills, deaths })),
    (a, b) => ({ kills: a.kills + b.kills, deaths: a.deaths + b.deaths }),
  ).map((e) => ({ name: e.name, maps: e.share.total, kd: e.kills / Math.max(e.deaths, 1) }))

export const kdTrendCard = (card: TipCard, events: ReturnType<typeof kdByEvent>): TipCard =>
  events.length === 0
    ? card
    : {
        ...card,
        chart: {
          kind: ChartKind.line,
          at: events.length - 1,
          points: events.map((e) => ({
            name: e.name,
            value: e.kd,
            text: `${e.kd.toFixed(2)}, ${e.maps} maps`,
          })),
        },
      }
