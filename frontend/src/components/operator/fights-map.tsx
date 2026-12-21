import { useState } from 'react'
import { FightKind, Side, useMapsFights } from '@/api/generated'
import { MapView } from '@/components/map/map-view'
import { Block, Note, Seg } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { ok } from '@/lib/query/api'
import { mapTitle, SIDE_LABEL } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { fightId, fightMarks, fightPoint } from './fights-data'

type FightsMapBlockProps = { team: string; map: string; window?: string; against?: string }

const SIDES = Object.values(Side).map((s) => [s, SIDE_LABEL[s]] as const)
const KINDS = [
  [FightKind.kill, 'Kills'],
  [FightKind.death, 'Deaths'],
] as const

// Where the team's kills and deaths happen on a map: the places they win and lose fights.
export function FightsMapBlock({ team, map, window, against }: FightsMapBlockProps) {
  const [side, setSide] = useState<Side>(Side.attacker)
  const [kind, setKind] = useState<FightKind>(FightKind.kill)
  const [hover, setHover] = useState<string>()
  const q = useMapsFights(team, { map, window, opponent: against })
  const f = ok(q.data)
  if (!f) return null
  const marks = fightMarks(f.cells, side, kind)
  const noun = kind === FightKind.kill ? 'kills' : 'deaths'
  return (
    <Block
      title={`Where do they win and lose fights on ${mapTitle(map)}?`}
      sub="Where their players stood when they made a kill, or died, by side. The 8 places with the most; a bigger mark is more of them. Hover a row or a mark for the numbers."
      aside={<span className="text-label text-muted-foreground">{f.games} maps</span>}
    >
      <div className="mb-3 flex flex-wrap gap-2">
        <Seg label="Side" value={side} options={SIDES} onChange={setSide} />
        <Seg label="Fights" value={kind} options={KINDS} onChange={setKind} />
      </div>
      {marks.length === 0 ? (
        <Note>
          No {noun} recorded on {SIDE_LABEL[side].toLowerCase()} here.
        </Note>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <MapView
            map={map}
            points={marks.map(fightPoint)}
            side={side}
            unit={noun}
            limit={marks.length}
            quiet
            hover={hover}
            onHover={setHover}
          />
          <ol className="min-w-0">
            {marks.map((c, i) => (
              <li
                key={fightId(c)}
                onMouseEnter={() => setHover(fightId(c))}
                onMouseLeave={() => setHover(undefined)}
                className={cn(
                  'flex items-baseline gap-3 rounded-md px-2 py-2',
                  hover === fightId(c) && 'bg-secondary',
                )}
              >
                <span className="w-4 text-label text-faint xn">{i + 1}</span>
                <span className="min-w-0 text-body">
                  <span className="font-medium">{c.callout ?? 'Open ground'}</span>
                  <span className="block text-label text-muted-foreground">
                    <Share
                      share={c.count}
                      unit={`${noun} on ${SIDE_LABEL[side].toLowerCase()}`}
                      percent
                    />
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Block>
  )
}
