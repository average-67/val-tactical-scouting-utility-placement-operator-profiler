import type { NextMap, MapReadiness, VetoBoard, VetoUsual } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { MapImage } from '@/components/shared/map-image'
import { Share } from '@/components/shared/share'
import { mapTitle } from '@/lib/text/format'

type ReadinessProps = { rows: MapReadiness[] }

export function ReadinessBlock({ rows }: ReadinessProps) {
  if (rows.length === 0) return null
  return (
    <Block
      title="Which maps do their sheet lines cover?"
      sub="Their sheet lines on each map that held in the next series. History, not a forecast"
    >
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <li key={r.map} className="flex items-center justify-between gap-3 py-2">
            <span className="flex items-center gap-2">
              <MapImage map={r.map} width={44} height={20} />
              {mapTitle(r.map)}
            </span>
            <Share share={r.lines_held} unit="lines" />
          </li>
        ))}
      </ul>
    </Block>
  )
}

type BoardProps = { rows: VetoBoard[] }

export function BoardBlock({ rows }: BoardProps) {
  if (rows.length === 0) return null
  return (
    <Block
      title="How often is each map picked or left over?"
      sub="Series that ran to a decider. A record, too few games to test"
    >
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <li key={r.map} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 py-2">
            <span className="flex items-center gap-2">
              <MapImage map={r.map} width={44} height={20} />
              {mapTitle(r.map)}
            </span>
            <span>
              Picked <Share share={r.picked} unit="series" />
            </span>
            <span>
              Left over <Share share={r.left} unit="series" />
            </span>
          </li>
        ))}
      </ul>
    </Block>
  )
}

type AfterLostProps = { picks: NextMap[] }

// The own pick that followed a lost map, one bar per map.
export function AfterLostMapBlock({ picks }: AfterLostProps) {
  if (picks.length === 0) return null
  return (
    <Block
      title="Which map do they pick after losing one?"
      sub="Their own pick in the next game of a series after a lost map. Counted from recorded series. History, not a forecast."
    >
      <BarList
        unit="lost maps"
        items={picks.map((p) => ({
          key: p.map,
          label: mapTitle(p.map),
          icon: <MapImage map={p.map} width={44} height={20} />,
          share: { count: p.count, total: p.total },
        }))}
      />
    </Block>
  )
}

type UsualProps = { rows: VetoUsual[] }

export function UsualBlock({ rows }: UsualProps) {
  if (rows.length === 0) return null
  return (
    <Block
      title="What do they usually do?"
      sub="The first ban they made most often, then the pick they made most often. A record from the shares above"
    >
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <li
            key={`${r.action}${r.subject}`}
            className="flex items-center justify-between gap-3 py-2"
          >
            <span className="flex items-center gap-2">
              {r.subject && <MapImage map={r.subject} width={44} height={20} />}
              {r.action === 'ban' ? 'First ban' : 'Pick'}:{' '}
              {r.subject ? mapTitle(r.subject) : 'none'}
            </span>
            <span>
              <Share share={r.rate} unit="series" percent />
              {r.league && (
                <>
                  , league <Share share={r.league} unit="series" percent />
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </Block>
  )
}
