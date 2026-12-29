import type { Share as ShareValue } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { GoPicture } from '@/components/shared/go'
import { HoldsUp } from '@/components/shared/holds-up'
import { RoleIcon } from '@/components/shared/icons'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useLinks } from '@/hooks/use-links'
import { LABEL } from '@/lib/stats/habits'
import { capitalise, mapTitle } from '@/lib/text/format'

type CompBlockProps = { agents: string[]; rate: ShareValue; map: string }

export function CompBlock({ agents, rate, map }: CompBlockProps) {
  const { row } = useAccuracyRows()
  const links = useLinks()
  return (
    <Block
      mark="shield"
      title={`Which agents do they field on ${mapTitle(map)}?`}
      lead="The five they start the map with most often."
      sub={`${LABEL.comp}.`}
      aside={<HoldsUp row={row('comp')} unit="maps" />}
    >
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <ul className="flex flex-wrap gap-4">
          {agents.map((a) => (
            <li key={a} className="flex flex-col items-center gap-1">
              <GoPicture go={links.agent(a, map)} label={capitalise(a)}>
                <AgentIcon name={a} size={64} />
              </GoPicture>
              <span className="flex items-center gap-1 text-label text-muted-foreground">
                <RoleIcon agent={a} size={14} />
                {capitalise(a)}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground">
          Played in <Share share={rate} unit="maps" percent />
        </p>
      </div>
    </Block>
  )
}
