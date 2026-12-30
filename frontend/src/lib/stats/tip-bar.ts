import { pct, type Share } from './shapes'
import { ChartKind, type TipCard } from './tip'

export const oneBar = (card: TipCard, share: Share, look?: string): TipCard =>
  share.total
    ? {
        ...card,
        chart: { kind: ChartKind.bars, bars: [{ part: pct(share), look }] },
      }
    : card
