import { fraction, isSmall, percentText } from '@/lib/stats/shapes'
import { fewNote } from '@/lib/stats/tip'
import { sideWord } from '@/lib/text/format'
import { AbilityIcon } from '@/components/shared/icons'
import { AgentIcon } from '@/components/shared/agent-icon'
import { MapTip } from './map-tip'
import type { MapPoint } from './use-map-view'

type ActiveTipProps = {
  point: MapPoint
  unit: string
  pinnable: boolean
  pinned: boolean
}

export function ActiveTip({ point: p, unit, pinnable, pinned }: ActiveTipProps) {
  return (
    <MapTip fx={p.u} fy={p.v}>
      <div className="flex items-center gap-1.5 font-medium text-foreground">
        {p.agent && <AgentIcon name={p.agent} size={18} />}
        {p.ability && <AbilityIcon ability={p.ability} size={16} />}
        <span>{p.label}</span>
      </div>
      <div className="mt-1 text-muted-foreground">
        {p.value ? (
          p.value
        ) : p.rate ? (
          <>
            {!isSmall(p.rate) && (
              <span className="font-medium text-foreground">{percentText(p.rate)} </span>
            )}
            <span className="xn">
              {fraction(p.rate)} {unit}
            </span>
            {fewNote(p.rate.total)}
          </>
        ) : (
          <span className="xn">
            {p.weight}
            {p.of ? ` of ${p.of}` : ''} {unit}
          </span>
        )}
        {p.side && <span>, {sideWord(p.side)}</span>}
      </div>
      {p.tip}
      {pinnable && (
        <div className="mt-1 text-caption text-faint">
          {pinned ? 'Pinned: press to unpin' : 'Press to pin'}
        </div>
      )}
    </MapTip>
  )
}
