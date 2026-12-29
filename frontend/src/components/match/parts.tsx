import { MapImage } from '@/components/shared/map-image'
import type { PickTile } from '@/components/shared/pick-tiles'
import { mapTitle } from '@/lib/text/format'
import { OurCalls } from './calls'
import type { MatchGame, MatchParts } from './part'
import { Players } from './players'
import { Timeline } from './timeline'
import { PicksAndBans } from './veto-strip'

const wonText = (won: boolean | null) => (won === null ? 'Level' : won ? 'Won' : 'Lost')

export const tileOf = (m: MatchGame): PickTile => ({
  key: m.map,
  name: mapTitle(m.map),
  image: <MapImage map={m.map} width={80} height={36} />,
  note: `${wonText(m.won)} ${m.score.count}:${m.score.total - m.score.count}`,
})

export const RESULT = {
  span: 6,
  mark: 'crosshair',
  lead: 'Choose a map: the parts below show that one.',
  sub: 'Counted from the recorded result. This is history, not a forecast.',
} as const

export const PARTS: MatchParts = {
  draft: {
    span: 12,
    mark: 'ban',
    lead: 'Bans, picks and the map left over, in order. The badge is the team that took the step.',
    sub: 'Counted from the recorded veto.',
    Body: PicksAndBans,
  },
  players: {
    span: 12,
    mark: 'crosshair',
    lead: 'Kills, deaths and assists on each map. The tinted row is the chosen map.',
    sub: 'Counted from the recorded rounds.',
    Body: Players,
  },
  timeline: {
    span: 12,
    mark: 'clock',
    lead: 'One column for each round: who won it and how it ended. Choose a round to read it.',
    sub: 'Counted from the recorded rounds. The chances are a record, not a forecast.',
    ofGame: true,
    Body: Timeline,
  },
  calls: {
    span: 6,
    mark: 'pin',
    lead: 'Our call for each ban and pick, made before it happened.',
    sub: 'Each step is called from their earlier series and the real bans and picks before it, then checked against the map they took. One earlier series is enough to name a map here. A frame marks a first time: a map the team had not picked in 10 or more picks here, or an agent the player had not played for this team in 20 or more maps here.',
    Body: OurCalls,
  },
}
