import { VetoAction, VetoWho } from '@/api/generated'
import type { VetoFollow, VetoMap, VetoOut, VetoPlanOut, VetoStep } from '@/api/generated'
import { Block, Note, Verdict } from '@/components/shared/layout'
import { HoldsUp } from '@/components/shared/holds-up'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { Share } from '@/components/shared/share'
import { Link } from '@tanstack/react-router'
import { useTeamList } from '@/hooks/use-teams'
import { useTop } from '@/components/shared/use-top'
import { mapTitle } from '@/lib/text/format'
import { windowLabel } from '@/lib/nav/window'
import { often } from './veto-top'
import { type First, likelyAt, type Turn } from '@/lib/veto/room'
import { MapRates } from './map-rates'
import { BansFirst, VetoRoom } from './veto-room'
import { AfterRows } from './veto-visual'

/** The maps of the series: played in the veto on this page, else the likely ones. */
const expected = (turns: Turn[], plan: VetoStep[]) => {
  const played = turns.filter((t) => t.action !== VetoAction.ban)
  const maps = played.flatMap((t) => t.map ?? likelyAt(t, plan) ?? []).map(mapTitle)
  const names = `${maps.slice(0, -1).join(', ')} and ${maps.at(-1)}`
  if (played.length && played.every((t) => t.map))
    return { lead: `They play ${names}.`, rest: 'By this veto.' }
  return maps.length > 1
    ? { lead: `Expect ${names}.`, rest: 'The likeliest picks, then the map left over.' }
    : undefined
}

type VetoVerdictProps = {
  who: string
  ban?: VetoMap
  pick?: VetoMap
  turns: Turn[]
  plan: VetoStep[]
}

export const VetoVerdict = ({ who, ban, pick, turns, plan }: VetoVerdictProps) => {
  const { row } = useAccuracyRows()
  const series = expected(turns, plan)
  return (
    <Verdict
      line={
        series ??
        (ban
          ? {
              lead: `${who} ${often(ban.first_bans).toLowerCase()} bans ${mapTitle(ban.map)} first${pick ? ` and picks ${mapTitle(pick.map)}` : ''}.`,
              rest: (
                <>
                  Banned first in <Share share={ban.first_bans} unit="series" percent />
                  {pick && (
                    <>
                      , picked in <Share share={pick.picks} unit="series" percent />
                    </>
                  )}
                  .
                </>
              ),
            }
          : pick && {
              lead: `${who} ${often(pick.picks).toLowerCase()} picks ${mapTitle(pick.map)}.`,
              rest: <Share share={pick.picks} unit="series" percent />,
            })
      }
      empty="No first ban or pick repeated in two series or more."
    >
      {!series && ban && <HoldsUp row={row('veto_first_ban')} unit="bans" label="First ban" />}
    </Verdict>
  )
}

type MapsBlockProps = { maps: VetoMap[]; chosen?: string }

export const MapsBlock = ({ maps, chosen }: MapsBlockProps) => (
  <Block
    mark="ban"
    title="Which maps do they ban and pick?"
    sub="Out of the series where the map was in the veto. Hover or tap a row for the counts. Faded: under 8 series."
    lead="Red: maps they avoid. Blue: maps they want. Most often banned, picked or left as decider first."
  >
    <MapRates maps={maps} chosen={chosen} />
  </Block>
)

type OrderBlockProps = {
  p?: VetoPlanOut
  planFailed: boolean
  opponent?: string
  team: string
  window?: string
  veto: VetoOut
  turns: Turn[]
  plan: VetoStep[]
  gone: string[]
  first: First
}

export function OrderBlock({
  p,
  planFailed,
  opponent,
  team,
  window,
  veto: { pool = [], maps },
  turns,
  plan,
  gone,
  first,
}: OrderBlockProps) {
  const { row } = useAccuracyRows()
  const names = first === VetoWho.team ? [team, opponent] : [opponent, team]
  return (
    <Block
      mark="pin"
      title="How will the veto go?"
      sub={
        <>
          The percentages are what each team did in its series before. Likely: the map their history
          points to among those left.
          {p && opponent && <Windows p={p} teams={names as string[]} />}
        </>
      }
      lead="Press a map to ban or pick it, step by step, as on the day."
      aside={
        opponent &&
        p?.order[0]?.map && <HoldsUp row={row('veto_first_ban')} unit="bans" label="First ban" />
      }
      controls={
        opponent &&
        pool.length === POOL && <BansFirst team={team} opponent={opponent} first={first} />
      }
    >
      {!opponent ? (
        <Note>
          No opponent chosen.{' '}
          <Link to="/teams/$team/opponent" params={{ team }} className="go">
            Choose the next opponent
          </Link>{' '}
          to play it.
        </Note>
      ) : pool.length === POOL ? (
        <VetoRoom
          team={team}
          opponent={opponent}
          window={window}
          pool={pool}
          maps={maps}
          turns={turns}
          plan={plan}
          gone={gone}
        />
      ) : (
        <Note>Their latest series does not name all seven maps.</Note>
      )}
      {planFailed && <Note>No map is marked as likely for this pair.</Note>}
    </Block>
  )
}

const POOL = 7

type AfterCardProps = { rows: VetoFollow[] }

export function AfterCard({ rows }: AfterCardProps) {
  const after = useTop('gone maps', rows)
  return (
    <Block
      className="mt-(--g) overflow-x-auto"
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
