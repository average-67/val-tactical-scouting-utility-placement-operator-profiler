import { useMapsOperator, Weapon } from '@/api/generated'
import type { KillAngle, Side } from '@/api/generated'
import { MapArrows, type ArrowMark } from '@/components/map/map-arrows'
import { MapView } from '@/components/map/map-view'
import { Block } from '@/components/shared/layout'
import { HoldsUp } from '@/components/shared/holds-up'
import { Share } from '@/components/shared/share'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { usePin } from '@/hooks/use-pin'
import { cellToUv, DEFAULT_GRID } from '@/lib/map/layer'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import { ok } from '@/lib/query/api'

const angleId = (a: KillAngle) => `${a.side}|${a.from_cell}|${a.to_cell}`

export function angleArrows(
  angles: KillAngle[],
  grid: number,
  active: (id: string) => boolean,
  onPick: (id: string) => void,
): ArrowMark[] {
  return angles.map((a) => ({
    id: angleId(a),
    from: cellToUv(a.from_cell, grid),
    to: cellToUv(a.to_cell, grid),
    count: a.kills.count,
    total: a.kills.total,
    label: `${a.kills.count}/${a.kills.total}`,
    title: `${a.kills.count}/${a.kills.total} kills from here to there, ${a.series} series`,
    on: active(angleId(a)),
    onPick,
  }))
}

type AnglesProps = {
  team: string
  window?: string
  map?: string
  side?: Side
  weapon: Weapon
  against?: string
}

// Where the Operator killed from and where the victims stood, as cells only. A kill cannot be
// found by its cell in the history filter, so the count stays a count.
export function Angles({ team, window, map, side, weapon, against }: AnglesProps) {
  const q = useMapsOperator(
    team,
    { map: map ?? '', window, weapon, opponent: against },
    { query: { enabled: !!team && !!map && weapon === Weapon.operator } },
  )
  const { row } = useAccuracyRows()
  const [pin, setPin] = usePin([team, window, map, weapon, against, side])
  const t = ok(q.data)
  const shown = (t?.angles ?? []).filter((a) => !side || a.side === side)
  if (!map || weapon !== Weapon.operator || !t || shown.length === 0) return null
  const pick = (id: string) => setPin(pin === id ? undefined : id)
  return (
    <Block
      title={`Where do their Operator kills come from on ${mapTitle(map)}?`}
      sub="An arrow runs from the cell the holder stood in to the cell the victim stood in. Angles with 3 or more kills from 2 or more series; the numbers are kills on the angle of all the team's Operator kills on that side."
    >
      <MapView
        map={map}
        unit="kills"
        grid={t.layer.grid ?? DEFAULT_GRID}
        points={[]}
        bare
        layer={
          <MapArrows
            marks={angleArrows(shown, t.layer.grid ?? DEFAULT_GRID, (id) => id === pin, pick)}
          />
        }
        className="max-w-[720px]"
      />
      <ul className="mt-3 grid gap-1 text-sm">
        {shown.map((a) => (
          <li key={angleId(a)}>
            <button
              type="button"
              aria-pressed={pin === angleId(a)}
              onClick={() => pick(angleId(a))}
              className={pin === angleId(a) ? 'font-medium' : undefined}
            >
              {capitalise(sideWord(a.side))}: <Share share={a.kills} unit="kills" />, {a.series}{' '}
              series
            </button>
          </li>
        ))}
      </ul>
      <HoldsUp row={row('operator_kill_angle')} unit="kills" className="mt-2 block" />
    </Block>
  )
}
