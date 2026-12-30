import type { HistoryMap } from '@/api/generated'
import { GoLink, GoSign } from '@/components/shared/go'
import { CastIcon } from '@/components/shared/icons'
import { Note, SubHead } from '@/components/shared/layout'
import { MapName, TeamName } from '@/components/shared/names'
import { Share } from '@/components/shared/share'
import { useLinks } from '@/hooks/use-links'
import { abilityTitle } from '@/lib/map/layer'
import { tipOn } from '@/lib/app/tips'
import { shareCard } from '@/lib/stats/tip-cards'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'

type UsedMostProps = { m: HistoryMap; team: string; opponent: string }

export function UsedMost({ m, team, opponent }: UsedMostProps) {
  const links = useLinks()
  return (
    <section className="@container">
      <SubHead>
        Utility <TeamName slug={team} /> used most on <MapName map={m.map} />
      </SubHead>
      {m.utility.length === 0 && <Note>The utility of this map is not in the data.</Note>}
      <ul className="grid gap-2 @lg:grid-cols-3 @[52rem]:grid-cols-5">
        {m.utility.map(({ ability, agent, casts, rounds }) => {
          const caster = m.players.find((p) => p.agent === agent)?.name
          const about = shareCard(
            `${capitalise(agent)}'s ${abilityTitle(ability).toLowerCase()}`,
            rounds,
            {
              unit: 'rounds',
              sub: 'Rounds with a cast',
              picture: <CastIcon agent={agent} ability={ability} size={32} />,
              rows: caster ? [{ name: 'Cast by', value: caster }] : [],
            },
          )
          return (
            <li
              key={ability}
              {...tipOn(about)}
              className="relative flex items-center gap-3 rounded-md border border-transparent bg-raised p-3 hover:border-(--line-strong)"
            >
              <CastIcon agent={agent} ability={ability} size={32} />
              <span className="min-w-0">
                <GoLink go={links.ability(ability, m.map, opponent)} whole className="font-medium">
                  {abilityTitle(ability)}
                  <GoSign />
                </GoLink>
                <span className="flex flex-wrap gap-x-2 text-caption text-muted-foreground">
                  <span className="text-foreground">{unitCount(casts, 'casts')}</span>
                  <Share share={rounds} unit="rounds" percent />
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
