import type { OperatorOut, TierHold } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { HoldsUp } from '@/components/shared/holds-up'
import { Gun } from '@/components/shared/icons'
import { PhotoTile } from '@/components/shared/photo-tile'
import { Plot } from '@/components/shared/plots'
import { AgentName } from '@/components/shared/names'
import { Block, SubHead } from '@/components/shared/layout'
import { useAccuracyRows } from '@/hooks/use-accuracy'
import { useKept } from '@/hooks/use-kept'
import { countText, fraction, isSmall, percentText, xOfN } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { SIDE_LABEL, capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { useLineup } from '@/hooks/use-lineup'
import { AgentArt } from '@/components/shared/agent-icon'
import { TIER_LABEL, TIER_WEAPON, holderOrder, topTicked } from './operator-data'
import { HolderChain } from './operator-visuals'

export function TiersBlock({ o }: { o: OperatorOut }) {
  const tiers = o.tiers ?? []
  if (tiers.length === 0) return null
  const { attacker, defender } = tiers[0].by_side
  return (
    <Block
      mark="credits"
      title="What do they buy?"
      lead="Rounds where at least one player had a gun of this class after the buy."
      sub="Under each class: how many of those rounds they won, both sides together. Hover or tap a class for the counts."
    >
      <Plot
        label="Guns they buy, by class"
        bars={[
          {
            name: `${SIDE_LABEL.attacker}, of ${countText(attacker.total)} rounds`,
            look: 'bg-side-1',
          },
          {
            name: `${SIDE_LABEL.defender}, of ${countText(defender.total)} rounds`,
            look: 'bg-side-2',
          },
        ]}
        items={tiers.map(tierItem)}
      />
    </Block>
  )
}

function tierItem(t: TierHold) {
  const sides = [t.by_side.attacker, t.by_side.defender]
  const name = TIER_LABEL[t.tier] ?? capitalise(t.tier)
  return {
    key: t.tier,
    values: sides.map((s) => s.count),
    tip: tip(
      name,
      `${SIDE_LABEL.attacker}: ${gamesLine(t.by_side.attacker, 'rounds')}`,
      `${SIDE_LABEL.defender}: ${gamesLine(t.by_side.defender, 'rounds')}`,
      `Both sides: ${gamesLine(t.held, 'rounds')}`,
      againstLine(t.held, t.league_held, undefined, 'rounds'),
      `Won: ${gamesLine(t.won, 'rounds')}`,
    ),
    under: (
      <>
        <span className="grid h-7 place-items-center">
          <Gun weapon={TIER_WEAPON[t.tier]} width={64} />
        </span>
        <span className="text-label font-semibold">{name}</span>
        {!isSmall(t.won) && (
          <span className="text-caption text-muted-foreground">won {percentText(t.won)}</span>
        )}
        <span className="xn">
          {isSmall(t.won) && 'won '}
          {fraction(t.won)}
        </span>
      </>
    ),
  }
}

type AgentSelectProps = { o: OperatorOut; gun: string; map?: string }

export function AgentSelectBlock({ o, gun, map }: AgentSelectProps) {
  const { row } = useAccuracyRows()
  const { player } = useLineup()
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
      <div className="grid items-start gap-x-8 gap-y-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <div role="group" aria-label="Lineup agents" className="flex flex-wrap gap-1.5">
            {ranks.map((r) => {
              const on = ticked.includes(r.agent)
              return (
                <button
                  key={r.agent}
                  type="button"
                  aria-pressed={on}
                  aria-label={capitalise(r.agent)}
                  onClick={() => toggle(r.agent)}
                  className={cn(
                    'press rounded-md p-0.5',
                    ticked.length === 5 && !on && 'opacity-60',
                  )}
                >
                  <AgentIcon name={capitalise(r.agent)} size={40} className="block" />
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-label text-muted-foreground">{ticked.length} of 5 picked</p>
          {pick && (
            <p className="mt-3">
              The player on <AgentName name={pick.agent} map={map} /> holds it most (
              {countText(pick.rounds)} league rounds in {countText(pick.maps)} maps).
            </p>
          )}
          {pick && <HolderChain agents={holderOrder(ranks, ticked)} map={map} />}
        </div>
        {last.length > 0 && (
          <div>
            <SubHead>Who had it last on each agent</SubHead>
            <ul className="grid grid-cols-2 gap-2 @md:grid-cols-4">
              {last.map((h) => (
                <li key={h.agent}>
                  <PhotoTile
                    go={h.player ? player(h.player, map) : undefined}
                    tip={tip(
                      `${h.player ?? 'No handle'} had it last on ${capitalise(h.agent)}`,
                      `${capitalise(h.agent)} held it in ${gamesLine(h.maps, 'maps')}`,
                      h.last_map_holder && `Also on their latest map with the ${gun}`,
                    )}
                    art={<AgentArt name={h.agent} />}
                    above={`${capitalise(h.agent)}${h.last_map_holder ? ', latest' : ''}`}
                    name={h.player ?? 'No handle'}
                    note={`${xOfN(h.maps, 'maps')}`}
                    className="min-h-36"
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Block>
  )
}
