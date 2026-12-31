import { VetoWho } from '@/api/generated'
import type { VetoFollow, VetoMap, VetoPlanOut } from '@/api/generated'
import { Block, Note } from '@/components/shared/layout/block'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { useTeamList } from '@/hooks/data/use-teams'
import type { VetoPlay } from '@/hooks/data/use-veto-play'
import { useTop } from '@/components/shared/layout/use-top'
import { windowLabel } from '@/lib/nav/window'
import { POOL } from '@/lib/veto/room'
import { MapRates } from './map-rates'
import { BansFirst, VetoRoom } from './veto-room'
import { AfterRows } from './veto-visual'

type MapsBlockProps = { maps: VetoMap[]; chosen?: string }

export const MapsBlock = ({ maps, chosen }: MapsBlockProps) => (
  <Block
    mark="ban"
    title="Which maps do they ban and pick?"
    sub="Out of the series where the map was in the veto. The dark part of a ban: not the first one. Point at a map for the counts."
    lead="Bans show maps they avoid, picks maps they want. Most often banned, picked or decider first."
  >
    <MapRates maps={maps} chosen={chosen} />
  </Block>
)

type OrderBlockProps = { team: string; opponent: string; play: VetoPlay }

export function OrderBlock({ team, opponent, play }: OrderBlockProps) {
  const { row } = useAccuracyRows()
  const { plan, first } = play
  const whole = play.pool.length === POOL
  return (
    <Block
      mark="pin"
      title="How will the veto go?"
      sub={
        <>
          The percentages are what each team did in its series before. Likely: the map their history
          points to among those left.
          {plan && (
            <Windows
              p={plan}
              teams={first === VetoWho.team ? [team, opponent] : [opponent, team]}
            />
          )}
        </>
      }
      lead="Press a map to ban or pick it, step by step, as on the day."
      test={
        plan?.order[0]?.map && <HoldsUp row={row('veto_first_ban')} unit="bans" label="First ban" />
      }
      controls={whole && <BansFirst team={team} opponent={opponent} first={first} />}
    >
      {whole ? (
        <VetoRoom team={team} opponent={opponent} play={play} />
      ) : (
        <Note>Their latest series does not name all seven maps.</Note>
      )}
      {play.failed && <Note>No map is marked as likely for this pair.</Note>}
    </Block>
  )
}

type AfterCardProps = { rows: VetoFollow[] }

export function AfterCard({ rows }: AfterCardProps) {
  const after = useTop('gone maps', rows)
  return (
    <Block
      className="overflow-x-auto"
      mark="pin"
      title="What do they pick when a map is gone?"
      lead="Left: the map that left the pool. Right: their next choice."
      sub="Series with that choice, out of the series where the map on the left was gone."
      few="series"
    >
      {after.rows.length === 0 ? (
        <Note>No repeated follow-up choice in this window.</Note>
      ) : (
        <AfterRows rows={after.rows} />
      )}
      {after.toggle}
    </Block>
  )
}

type WindowsProps = { p: VetoPlanOut; teams: string[] }

function Windows({ p, teams: [first, second] }: WindowsProps) {
  const { name } = useTeamList()
  return (
    <span data-testid="veto-windows">
      {' '}
      Read in each team's own window: {name(first)}, {windowLabel(p.team_window)}; {name(second)},{' '}
      {windowLabel(p.opponent_window)}.
    </span>
  )
}
