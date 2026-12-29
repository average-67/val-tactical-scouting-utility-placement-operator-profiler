import { AgentIcon } from '@/components/shared/agent-icon'
import { Part } from '@/components/shared/layout'
import type { FirstAgent } from '@/lib/stats/first-times'
import { capitalise, mapTitle } from '@/lib/text/format'

/** Agents a player brought out for the first time in the series, after 20 or more maps for the team. */
export const FirstAgents = ({ rows }: { rows: FirstAgent[] }) =>
  rows.length > 0 && (
    <Part title="Played for the first time" className="mt-5">
      <ul className="flex flex-wrap gap-x-6 gap-y-3">
        {rows.map((f) => (
          <li key={f.map + f.player} className="flex items-center gap-2.5">
            <AgentIcon name={f.agent} size={36} className="rounded-md" />
            <span>
              <span className="block font-medium">
                {f.player} on {capitalise(f.agent)}
              </span>
              <span className="block text-label text-muted-foreground">
                {mapTitle(f.map)}, after {f.before} maps here
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Part>
  )
