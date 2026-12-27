import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import type { OperatorOut, Weapon } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { HoldsUp } from '@/components/shared/holds-up'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { HeatCell } from '@/components/shared/heat-cell'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { TIER_LABEL, holderOrder, topTicked } from './operator-data'
import { HistoryPopover } from '@/components/shared/history-popover'
import { HolderChain, TierImage } from './operator-visuals'

export function TiersBlock({ o }: { o: OperatorOut }) {
  const tiers = o.tiers ?? []
  if (tiers.length === 0) return null
  const cols = tiers.map((t) => ({
    tier: t.tier,
    cells: [t.held, t.by_side.attacker, t.by_side.defender, t.won],
  }))
  return (
    <Block
      mark="credits"
      title="What do they buy?"
      lead="Stronger colour: more of their rounds."
      sub="Rounds where at least one player had a weapon of the class at the end of the buy phase, then the rounds won with it."
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-separate border-spacing-1 text-center">
          <caption className="sr-only">Rounds by class of gun</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Class</span>
              </th>
              {TIER_COLS.map((c) => (
                <th key={c} scope="col" className="text-label font-normal text-muted-foreground">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cols.map((r) => {
              const name = TIER_LABEL[r.tier] ?? capitalise(r.tier)
              return (
                <tr key={r.tier}>
                  <th scope="row" className="pr-3 text-left font-medium">
                    <span className="flex items-center gap-2">
                      <TierImage tier={r.tier} />
                      {name}
                    </span>
                  </th>
                  {r.cells.map((s, i) => (
                    <HeatCell
                      key={TIER_COLS[i]}
                      share={s}
                      top={100}
                      tip={`${name}, ${TIER_COLS[i].toLowerCase()}: ${s.count} of ${s.total} rounds`}
                    />
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Block>
  )
}

const TIER_COLS = ['Bought', 'On attack', 'On defence', 'Rounds won']

type AgentSelectProps = { o: OperatorOut; gun: string; weapon: Weapon }

export function AgentSelectBlock({ o, gun, weapon }: AgentSelectProps) {
  const { row } = useAccuracyRows()
  const [ticked, setTicked] = useState<string[]>([])
  const ranks = o.holder_agents ?? []
  const last = (o.last_holder ?? []).filter((h) => h.maps.count > 1)
  if (ranks.length === 0 && last.length === 0) return null
  const pick = topTicked(ranks, ticked)
  const toggle = (a: string) =>
    setTicked((t) => (t.includes(a) ? t.filter((x) => x !== a) : t.length < 5 ? [...t, a] : t))
  return (
    <Block
      mark="scope"
      title={`Who will hold the ${gun}?`}
      sub="By the league's rounds per map with each agent. The list under it is who held it on each agent last."
      lead={`Tap the 5 agents they picked (${ticked.length} of 5).`}
    >
      <div role="group" aria-label="Lineup agents" className="flex flex-wrap gap-1">
        {ranks.map((r) => (
          <button
            key={r.agent}
            type="button"
            aria-pressed={ticked.includes(r.agent)}
            onClick={() => toggle(r.agent)}
            className={cn(
              'press flex items-center gap-1 rounded-md px-2 py-1 text-label',
              ticked.includes(r.agent) ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            <AgentIcon name={capitalise(r.agent)} size={18} /> {capitalise(r.agent)}
          </button>
        ))}
      </div>
      {pick && (
        <p className="mt-3">
          The player on {capitalise(pick.agent)} holds it most ({pick.rounds} league rounds in{' '}
          {pick.maps} maps).
        </p>
      )}
      {pick && <HolderChain agents={holderOrder(ranks, ticked)} />}
      <HoldsUp row={row('operator_holder_at_agent_select')} unit="maps" />
      {last.length > 0 && (
        <h3 className="mt-5 text-label text-muted-foreground">Who had it last on each agent</h3>
      )}
      {last.length > 0 && (
        <ul className="mt-2 space-y-1">
          {last.map((h) => (
            <li key={h.agent} className="flex flex-wrap items-center gap-x-2">
              <AgentIcon name={capitalise(h.agent)} size={18} />
              <ArrowRight aria-hidden className="size-3.5 text-faint" />
              <span>
                {h.player ?? 'no handle'} had it last. {capitalise(h.agent)} held it in{' '}
                <HistoryPopover
                  title={`Maps with the ${gun} on ${capitalise(h.agent)}`}
                  extra={{ agent: h.agent, how: 'held', weapon }}
                >
                  <Share share={h.maps} unit="maps" />
                </HistoryPopover>
                {h.last_map_holder ? `, their latest map with the ${gun} too` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Block>
  )
}
