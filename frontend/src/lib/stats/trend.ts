import { GREY_UNDER, pct, percentText, type Share, xOfN } from './shapes'
import { ChartKind, type TipCard } from './tip'

export type Case = { event: string; hit: boolean }
export type TrendPoint = { name: string; share: Share }

const LEAST_POINTS = 3
export const LAST = 10

const joined = (a: TrendPoint, b: TrendPoint): TrendPoint => ({
  name: `${a.name.split(' to ')[0]} to ${b.name.split(' to ').at(-1)}`,
  share: { count: a.share.count + b.share.count, total: a.share.total + b.share.total },
})

export function byEvent(cases: Case[]): TrendPoint[] {
  const events: TrendPoint[] = []
  for (const { event, hit } of cases) {
    const last = events.at(-1)
    const share = { count: Number(hit), total: 1 }
    if (last?.name === event) last.share = joined(last, { name: event, share }).share
    else events.push({ name: event, share })
  }
  const points: TrendPoint[] = []
  for (const event of events) {
    const last = points.at(-1)
    if (last && last.share.total < GREY_UNDER) points[points.length - 1] = joined(last, event)
    else points.push(event)
  }
  const tail = points.at(-1)
  if (points.length > 1 && tail && tail.share.total < GREY_UNDER)
    points.splice(-2, 2, joined(points.at(-2)!, tail))
  return points.length < LEAST_POINTS ? [] : points
}

export const trendCard = (title: string, share: Share, unit: string, points: TrendPoint[]) =>
  ({
    title,
    sub: 'Event by event, the latest on the right',
    value: percentText(share),
    chart: {
      kind: ChartKind.line,
      at: points.length - 1,
      points: points.map((p) => ({
        name: p.name,
        value: pct(p.share),
        text: `${percentText(p.share)}, ${xOfN(p.share, unit)}`,
      })),
    },
  }) satisfies TipCard

export const lastCard = (title: string, share: Share, last: boolean[], unit: string): TipCard => ({
  title,
  value: percentText(share),
  rows: [
    {
      name: `Last ${last.length}`,
      value: xOfN({ count: last.filter(Boolean).length, total: last.length }, `${unit} won`),
    },
  ],
})
