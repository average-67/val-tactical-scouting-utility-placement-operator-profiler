import type { OperatorOut, TierHold } from '@/api/generated'
import { AgentArt } from '@/components/shared/agent-icon'
import { Gun } from '@/components/shared/icons'
import { PhotoTile } from '@/components/shared/photo-tile'
import { Plot } from '@/components/shared/plots'
import { Share } from '@/components/shared/share'
import { Block } from '@/components/shared/layout'
import { useLineup } from '@/hooks/use-lineup'
import { countText, shareText } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { SIDE_LABEL, capitalise } from '@/lib/text/format'
import { TIER_LABEL, TIER_WEAPON } from './operator-data'

export function TiersBlock({ o }: { o: OperatorOut }) {
  const tiers = o.tiers ?? []
  if (tiers.length === 0) return null
  const { attacker, defender } = tiers[0].by_side
  return (
    <Block
      mark="credits"
      title="What do they buy?"
      lead="Rounds where at least one player had a gun of this class after the buy."
      sub="Under each class: how many of those rounds they won, both sides together. Point at a class for the counts."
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
    picture: (
      <span className="grid h-7 place-items-center">
        <Gun weapon={TIER_WEAPON[t.tier]} name={name} width={64} />
      </span>
    ),
    name,
    note: (
      <>
        won <Share share={t.won} unit="rounds" percent compact />
      </>
    ),
  }
}

type LastHoldersProps = { o: OperatorOut; gun: string; map?: string }

export function LastHoldersBlock({ o, gun, map }: LastHoldersProps) {
  const { player } = useLineup()
  const last = (o.last_holder ?? []).filter((h) => h.maps.count > 1)
  if (last.length === 0) return null
  return (
    <Block
      mark="scope"
      title={`Who had the ${gun} last on each agent?`}
      sub="Maps where a player on that agent had it, out of all their maps. Agents with only one such map are left out."
    >
      <ul className="grid grid-cols-2 gap-2 @md:grid-cols-4">
        {last.map((h) => (
          <li key={h.agent}>
            <PhotoTile
              go={h.player ? player(h.player, map) : undefined}
              tip={tip(
                `${h.player ?? 'No handle'} had it last on ${capitalise(h.agent)}`,
                `Held it on ${capitalise(h.agent)}: ${gamesLine(h.maps, 'maps')}`,
                h.last_map_holder && `Also on their latest map with the ${gun}`,
              )}
              art={<AgentArt name={h.agent} />}
              above={`${capitalise(h.agent)}${h.last_map_holder ? ', latest' : ''}`}
              name={h.player ?? 'No handle'}
              note={shareText(h.maps, 'maps')}
              className="min-h-36"
            />
          </li>
        ))}
      </ul>
    </Block>
  )
}
