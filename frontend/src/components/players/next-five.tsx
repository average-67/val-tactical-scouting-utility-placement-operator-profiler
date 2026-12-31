import { type LastTime, type NextAgent, useAccuracy } from '@/api/generated'
import { PlayerLabel } from '@/components/shared/pictures/player-flag'
import { AgentArt, AgentIcon } from '@/components/shared/pictures/agent-icon'
import { ShareBar } from '@/components/shared/charts/bars'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { Block } from '@/components/shared/layout/block'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { Share } from '@/components/shared/charts/share'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'
import { useLinks } from '@/hooks/address/use-links'
import { lastTime } from '@/lib/forecast/agent-turns'
import { ok } from '@/lib/query/api'
import { once } from '@/lib/query/query'
import { capitalise, mapTitle } from '@/lib/text/format'

const HowSure = ({ last }: { last: LastTime }) => {
  const by = ok(useAccuracy(once).data)?.agents_by_last ?? []
  const sure = by.find((x) => x.recent === last.recent && x.won === last.won)
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pb-4 text-label">
      <p>
        Last time here: <strong>{lastTime(last, ' their latest map')}</strong>
      </p>
      {sure && (
        <dl
          aria-label="How sure"
          className="grid grow grid-cols-[auto_minmax(4rem,12rem)_auto] items-center gap-x-3 gap-y-1"
        >
          {[
            { name: 'First name', share: sure.first },
            ...(last.recent ? [] : [{ name: 'Two names', share: sure.two }]),
          ].map(({ name, share }) => (
            <div key={name} className="col-span-3 grid grid-cols-subgrid items-center">
              <dt>{name}</dt>
              <ShareBar share={share} sm />
              <dd>
                <Share share={share} unit="agents" percent />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

type NextFiveProps = { five: NextAgent[]; map: string; last?: LastTime | null }

export function NextFive({ five, map, last }: NextFiveProps) {
  const { row } = useAccuracyRows()
  const links = useLinks()
  return (
    <Block
      mark="crosshair"
      title={`Which agents next on ${mapTitle(map)}?`}
      lead="The players of their latest map, on the agents of their last time here."
      sub="A new player takes the agent left over. Under each: how many of the player's maps here were on that agent, for any team. When their last time here is over 21 days old, a second name is shown too. The bars: how often we were right when the last time was as old and went the same way."
      aside={
        <span className="flex flex-wrap gap-x-4">
          <HoldsUp row={row('next_agent')} unit="agents" label="Each agent" />
          <HoldsUp row={row('next_five')} unit="maps" label="All five" />
        </span>
      }
    >
      {last && <HowSure last={last} />}
      <ul className="grid grid-cols-2 gap-3 @lg:grid-cols-5">
        {five.map(({ player, agent, second, before }) => (
          <li key={player} className="h-52">
            <PhotoTile
              art={<AgentArt name={agent} />}
              above={<PlayerLabel name={player} />}
              name={capitalise(agent)}
              note={
                <>
                  {before.total ? `${before.count}/${before.total} maps here` : 'First time here'}
                  {second && last && !last.recent && (
                    <span className="mt-1 flex items-center gap-1.5 text-white">
                      or <AgentIcon name={second} size={20} /> {capitalise(second)}
                    </span>
                  )}
                </>
              }
              go={links.agent(agent, map)}
            />
          </li>
        ))}
      </ul>
    </Block>
  )
}
