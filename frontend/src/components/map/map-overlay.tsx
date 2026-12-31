import { countText, isSmall, percentText, unitOf, xOfN } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { SIDE_LABEL } from '@/lib/text/format'
import { AbilityIcon, CastIcon } from '@/components/shared/pictures/icons'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { MapTip } from './map-tip'
import type { MapPoint } from './use-map-view'

function pictureOf({ agent, ability }: MapPoint) {
  if (agent && ability) return <CastIcon agent={agent} ability={ability} size={36} />
  if (agent) return <AgentIcon name={agent} size={36} />
  return ability ? <AbilityIcon ability={ability} size={28} /> : undefined
}

function headline({ rate, rows, chart, weight, of }: MapPoint, unit: string) {
  if (rate) return { value: percentText(rate), count: xOfN(rate, unit), few: isSmall(rate) }
  if (rows || chart) return {}
  return of
    ? { value: `${countText(weight)}/${countText(of)}`, count: unit }
    : { value: countText(weight), count: unitOf(weight, unit) }
}

type ActiveTipProps = {
  point: MapPoint
  unit: string
  pinnable: boolean
  pinned: boolean
  onClose: () => void
}

export function ActiveTip({ point: p, unit, pinnable, pinned, onClose }: ActiveTipProps) {
  const card: TipCard = {
    title: p.label,
    sub: p.side && SIDE_LABEL[p.side],
    picture: pictureOf(p),
    ...headline(p, unit),
    unit,
    chart: p.chart,
    rows: p.rows,
    foot: pinnable ? [pinned ? 'Pinned: press to unpin' : 'Press to pin'] : undefined,
  }
  return <MapTip fx={p.u} fy={p.v} card={card} onClose={onClose} />
}
