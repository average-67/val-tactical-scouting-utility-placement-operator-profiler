import type { WinEstimate } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { useTeamList } from '@/hooks/use-teams'
import { chancePercent } from '@/lib/text/history-text'
import { HoldsUp } from '@/components/shared/holds-up'

type RecordsProps = { w: WinEstimate; team: string; opponent: string }

function Records({ w, team, opponent }: RecordsProps) {
  const { name } = useTeamList()
  return (
    <ul className="mt-1 grid gap-1">
      {[team, opponent].map((slug) => {
        const r = w.records[slug]
        return (
          r && (
            <li key={slug}>
              {name(slug)} won <Share share={r} unit="maps" percent={w.ready} />
            </li>
          )
        )
      })}
    </ul>
  )
}

type AnswerProps = { w: WinEstimate; team: string; opponent: string }

function Answer({ w, team, opponent }: AnswerProps) {
  const { name } = useTeamList()
  if (!w.ready)
    return (
      <p className="font-medium">
        Not enough maps to say how {name(team)} would do against {name(opponent)}. Each team needs
        10 maps.
      </p>
    )
  return (
    <>
      <p className="text-base font-medium">
        Estimated chance that {name(team)} wins one map against {name(opponent)}:{' '}
        {chancePercent(w.chance)}.
      </p>
      <p className="mt-1 text-muted-foreground">
        Worked out from each team's own maps, not from the two teams' meetings:
      </p>
    </>
  )
}

type WinChanceProps = { w: WinEstimate; team: string; opponent: string }

export function WinChance({ w, team, opponent }: WinChanceProps) {
  return (
    <Block
      title="Chance on one map"
      sub="Estimated from both teams' maps in every window. It is the chance on one map, with no home side."
    >
      <Answer w={w} team={team} opponent={opponent} />
      <Records w={w} team={team} opponent={opponent} />
      <HoldsUp row={w.accuracy ?? undefined} unit="maps" className="mt-2 block" />
    </Block>
  )
}
