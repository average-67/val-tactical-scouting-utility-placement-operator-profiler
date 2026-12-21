import { useState } from 'react'
import { FightKind, Side, useMapsFights } from '@/api/generated'
import { MapView } from '@/components/map/map-view'
import { Gun } from '@/components/shared/icons'
import { Block, Note, Seg } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { ok } from '@/lib/query/api'
import { mapTitle, SIDE_LABEL } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { fightGuns, fightId, fightMarks, fightPoint, gunsAt } from './fights-data'

type FightsMapBlockProps = { team: string; map: string; window?: string; against?: string }

const SIDES = Object.values(Side).map((s) => [s, SIDE_LABEL[s]] as const)
const KINDS = [
  [FightKind.kill, 'Kills'],
  [FightKind.death, 'Deaths'],
] as const
const ALL = 'all'

// Where the team's kills and deaths happen on a map, over every gun or with one of them.
export function FightsMapBlock({ team, map, window, against }: FightsMapBlockProps) {
  const [side, setSide] = useState<Side>(Side.attacker)
  const [kind, setKind] = useState<FightKind>(FightKind.kill)
  const [gun, setGun] = useState<string>(ALL)
  const [hover, setHover] = useState<string>()
  const cells = ok(useMapsFights(team, { map, window, opponent: against }).data)?.cells
  if (!cells) return null
  const guns = fightGuns(cells, { side, kind })
  const weapon = guns.includes(gun) ? gun : undefined
  const marks = fightMarks(cells, { side, kind, weapon })
  const noun = kind === FightKind.kill ? 'kills' : 'deaths'
  const top = marks[0]?.count.count ?? 1
  return (
    <Block
      title={`Where do they fight on ${mapTitle(map)}?`}
      sub={`Where their players stood when they made a kill, or died. Pick a gun to see only its ${noun}. The 8 busiest places, out of all ${noun} on that side.`}
    >
      <div className="mb-3 flex flex-wrap gap-2">
        <Seg label="Side" value={side} options={SIDES} onChange={setSide} />
        <Seg label="Fights" value={kind} options={KINDS} onChange={setKind} />
        <Seg
          label="Gun"
          value={weapon ?? ALL}
          options={[
            [ALL, 'All guns'] as const,
            ...guns.map((w) => [w, <Gun key={w} weapon={w} width={44} />] as const),
          ]}
          onChange={setGun}
        />
      </div>
      {marks.length === 0 ? (
        <Note>No {noun} recorded here.</Note>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <MapView
            map={map}
            points={marks.map((c) => fightPoint(cells, c))}
            side={side}
            unit={noun}
            limit={marks.length}
            quiet
            hover={hover}
            onHover={setHover}
          />
          <ol className="min-w-0">
            {marks.map((c) => (
              <li
                key={fightId(c)}
                onMouseEnter={() => setHover(fightId(c))}
                onMouseLeave={() => setHover(undefined)}
                className={cn('rounded-md px-2 py-2', hover === fightId(c) && 'bg-secondary')}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{c.callout ?? 'Open ground'}</span>
                  <Share share={c.count} unit={noun} />
                </span>
                <span className="mt-1.5 flex items-center gap-4">
                  <span className="h-2 min-w-0 flex-1 rounded-full bg-track" aria-hidden>
                    <span
                      className={cn(
                        'block h-full rounded-full',
                        side === Side.attacker ? 'bg-side-1' : 'bg-side-2',
                      )}
                      style={{ width: `${(100 * c.count.count) / top}%` }}
                    />
                  </span>
                  {!weapon && (
                    <span className="flex w-40 items-center gap-3">
                      {gunsAt(cells, c)
                        .slice(0, 2)
                        .map((g) => (
                          <span
                            key={g.weapon}
                            className="flex items-center gap-1.5 text-label text-muted-foreground"
                          >
                            <Gun weapon={g.weapon!} width={40} />
                            {g.count.count}
                          </span>
                        ))}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Block>
  )
}
