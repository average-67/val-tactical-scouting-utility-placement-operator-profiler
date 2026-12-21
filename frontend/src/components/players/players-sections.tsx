import { AgentIcon } from '@/components/shared/agent-icon'
import { Verdict } from '@/components/shared/layout'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { percentOf } from '@/lib/stats/shapes'
import { kd, kdText, perRound } from './fights-data'
import type { Fought } from './fights-data'

const most = (players: Fought[], score: (p: Fought) => number) =>
  [...players].sort((a, b) => score(b) - score(a))[0]

export function PlayersVerdict({ players }: { players: Fought[] }) {
  const star = most(players, (p) => kd(p.fights))
  const entry = most(players, (p) => percentOf(p.fights.first_kills))
  const first = most(players, (p) => percentOf(p.fights.first_deaths))
  const lines: Line[] = []
  if (star)
    lines.push({
      lead: `${star.name} leads the team: ${kdText(star.fights)} kills per death, ${perRound(star.fights)} damage a round.`,
      rest: `${star.fights.kills} kills and ${star.fights.deaths} deaths in ${star.fights.rounds} rounds.`,
    })
  if (entry)
    lines.push({
      lead: `${entry.name} opens the most rounds.`,
      rest: (
        <>
          First kill of the round in{' '}
          <Share share={entry.fights.first_kills} unit="rounds" percent />.
        </>
      ),
    })
  if (first && first.name !== entry?.name)
    lines.push({
      lead: `${first.name} dies first most often.`,
      rest: (
        <>
          First death of the round in{' '}
          <Share share={first.fights.first_deaths} unit="rounds" percent />.
        </>
      ),
    })
  const lead = star?.agents[0]?.agent
  return (
    <Verdict
      lines={lines}
      empty="No round detail for these players in this window."
      image={lead && <AgentIcon name={lead} size={150} className="rounded-none bg-transparent" />}
    />
  )
}
