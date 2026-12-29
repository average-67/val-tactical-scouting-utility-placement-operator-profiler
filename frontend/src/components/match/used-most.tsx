import type { HistoryMap } from '@/api/generated'
import { GoLink, GoSign } from '@/components/shared/go'
import { CastIcon } from '@/components/shared/icons'
import { Note, SubHead } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import { abilityTitle } from '@/lib/map/layer'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise, mapTitle } from '@/lib/text/format'

type UsedMostProps = { m: HistoryMap; team: string; opponent: string }

export function UsedMost({ m, team, opponent }: UsedMostProps) {
  const { name } = useTeamList()
  const links = useLinks()
  return (
    <section className="@container">
      <SubHead>
        Utility <GoLink go={links.team(team)}>{name(team)}</GoLink> used most on{' '}
        <GoLink go={links.map(m.map)}>{mapTitle(m.map)}</GoLink>
      </SubHead>
      {m.utility.length === 0 && <Note>The utility of this map is not in the data.</Note>}
      <ul className="grid gap-2 @lg:grid-cols-3 @[52rem]:grid-cols-5">
        {m.utility.map(({ ability, agent, casts, rounds }) => {
          const caster = m.players.find((p) => p.agent === agent)?.name
          return (
            <li
              key={ability}
              data-tip={tip(
                `${capitalise(agent)}'s ${abilityTitle(ability).toLowerCase()}`,
                `${casts} casts${caster ? ` by ${caster}` : ''}`,
                gamesLine(rounds, 'rounds'),
              )}
              className="relative flex items-center gap-3 rounded-md border border-transparent bg-raised p-3 hover:border-brand hover:bg-accent-tint"
            >
              <CastIcon agent={agent} ability={ability} size={32} />
              <span className="min-w-0">
                <GoLink
                  go={links.ability(ability, m.map, opponent)}
                  whole
                  className="font-medium no-underline"
                >
                  {abilityTitle(ability)}
                  <GoSign />
                </GoLink>
                <span className="flex flex-wrap gap-x-2 text-caption text-muted-foreground">
                  <span className="text-foreground">{casts} casts</span>
                  <Share share={rounds} unit="rounds" />
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
