import { ArrowRight } from 'lucide-react'
import type { OperatorOut, TierHold } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { HoldsUp } from '@/components/shared/holds-up'
import { PairBars } from '@/components/shared/bars'
import { AgentName, PlayerName } from '@/components/shared/names'
import { Block, SubHead } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useKept } from '@/hooks/use-kept'
import { countText } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { SIDE_LABEL, capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { TIER_LABEL, holderOrder, topTicked } from './operator-data'
import { HolderChain, TierImage } from './operator-visuals'

export function TiersBlock({ o }: { o: OperatorOut }) {
  const tiers = o.tiers ?? []
  if (tiers.length === 0) return null
  return (
    <Block
      mark="credits"
      title="What do they buy?"
      lead="Bars: how often at least one player had a gun of this class after the buy."
      sub="Under each class: how many of those rounds they won, both sides together. Hover or tap a row for the counts."
    >
      <div className="@md:[--label:12.5rem]">
        <PairBars names={[SIDE_LABEL.attacker, SIDE_LABEL.defender]} items={tiers.map(tierItem)} />
      </div>
    </Block>
  )
}

const tierItem = (t: TierHold) => ({
  key: t.tier,
  label: TIER_LABEL[t.tier] ?? capitalise(t.tier),
  icon: <TierImage tier={t.tier} width={60} height={24} />,
  a: t.by_side.attacker,
  b: t.by_side.defender,
  note: (
    <>
      Won <Share share={t.won} unit="rounds" percent compact />
    </>
  ),
  hint: [
    `Both sides: ${gamesLine(t.held, 'rounds')}`,
    againstLine(t.held, t.league_held, undefined, 'rounds'),
    `Won: ${gamesLine(t.won, 'rounds')}`,
  ]
    .filter(Boolean)
    .join('\n'),
})

type AgentSelectProps = { o: OperatorOut; gun: string; map?: string }

export function AgentSelectBlock({ o, gun, map }: AgentSelectProps) {
  const { row } = useAccuracyRows()
  const [ticked, setTicked] = useKept<string[]>('lineup agents', [])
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
      aside={<HoldsUp row={row('operator_holder_at_agent_select')} unit="maps" />}
      sub="By the league's rounds per map with each agent. The list under it is who held it on each agent last."
      lead="Tap the 5 agents they picked."
    >
      <div role="group" aria-label="Lineup agents" className="flex flex-wrap gap-1 max-md:gap-y-4">
        {ranks.map((r) => (
          <button
            key={r.agent}
            type="button"
            aria-pressed={ticked.includes(r.agent)}
            onClick={() => toggle(r.agent)}
            className={cn(
              'tap press flex items-center gap-1 rounded-md px-2 py-1 text-label',
              ticked.includes(r.agent) ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            <AgentIcon name={capitalise(r.agent)} size={18} /> {capitalise(r.agent)}
          </button>
        ))}
        <span className="self-center px-1 text-label text-muted-foreground">
          {ticked.length} of 5 picked
        </span>
      </div>
      {pick && (
        <p className="mt-3">
          The player on <AgentName name={pick.agent} map={map} /> holds it most (
          {countText(pick.rounds)} league rounds in {countText(pick.maps)} maps).
        </p>
      )}
      {pick && <HolderChain agents={holderOrder(ranks, ticked)} map={map} />}
      {last.length > 0 && (
        <div className="mt-5">
          <SubHead>Who had it last on each agent</SubHead>
        </div>
      )}
      {last.length > 0 && (
        <ul className="grid gap-1">
          {' '}
          {last.map((h) => (
            <li
              key={h.agent}
              data-tip={tip(
                `${h.player ?? 'No handle'} had it last on ${capitalise(h.agent)}`,
                `${capitalise(h.agent)} held it in ${gamesLine(h.maps, 'maps')}`,
                h.last_map_holder && `Also on their latest map with the ${gun}`,
              )}
              className="row-live flex items-center gap-2 rounded-sm px-1.5 py-1"
            >
              <AgentIcon name={capitalise(h.agent)} size={24} />
              <ArrowRight aria-hidden className="size-3.5 text-faint" />
              <span className="font-medium">
                {h.player ? <PlayerName name={h.player} map={map} /> : 'No handle'}
              </span>
              {h.last_map_holder && (
                <span className="rounded-sm bg-raised px-1.5 text-caption text-muted-foreground">
                  latest map
                </span>
              )}
              <Share share={h.maps} unit="maps" className="ml-auto" />
            </li>
          ))}
        </ul>
      )}
    </Block>
  )
}
