import { PlayerLabel } from '@/components/shared/pictures/player-flag'
import type { OperatorOut, TierHold } from '@/api/generated'
import { AgentArt } from '@/components/shared/pictures/agent-icon'
import { Gun } from '@/components/shared/pictures/icons'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { Plot } from '@/components/shared/charts/plot'
import { WonRate } from '@/components/shared/charts/won-rate'
import { Block } from '@/components/shared/layout/block'
import { useLineup } from '@/hooks/data/use-lineup'
import { shareText } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { SIDE_LABEL, capitalise } from '@/lib/text/format'
import { TIER_LABEL, TIER_WEAPON } from './operator-data'

export function TiersBlock({ o }: { o: OperatorOut }) {
  const tiers = o.tiers ?? []
  if (tiers.length === 0) return null
  return (
    <Block
      mark="credits"
      title="What do they buy?"
      lead="Rounds where at least one player had a gun of this class after the buy."
      sub="The green percent: how many of those rounds they won, both sides together. Point at a bar for its rounds."
    >
      <Plot
        label="Guns they buy, by class"
        bars={[
          {
            name: SIDE_LABEL.attacker,
            look: 'bg-side-1',
          },
          {
            name: SIDE_LABEL.defender,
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
    tip: shareCard(name, t.held, {
      unit: 'rounds',
      sub: 'Rounds with one',
      league: t.league_held,
    }),
    barTips: [
      shareCard(SIDE_LABEL.attacker, t.by_side.attacker, { unit: 'rounds' }),
      shareCard(SIDE_LABEL.defender, t.by_side.defender, { unit: 'rounds' }),
    ],
    noteTip: shareCard('Rounds won', t.won, { unit: 'rounds' }),
    picture: (
      <span className="grid h-7 place-items-center">
        <Gun weapon={TIER_WEAPON[t.tier]} name={name} width={64} />
      </span>
    ),
    name,
    note: <WonRate won={t.won} />,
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
              tip={shareCard(
                `${h.player ?? 'No handle'} had it last on ${capitalise(h.agent)}`,
                h.maps,
                {
                  unit: 'maps',
                  sub: `Maps ${capitalise(h.agent)} held it`,
                  hint: h.last_map_holder ? `Also on their latest map with the ${gun}` : undefined,
                },
              )}
              art={<AgentArt name={h.agent} />}
              above={`${capitalise(h.agent)}${h.last_map_holder ? ', latest' : ''}`}
              name={h.player ? <PlayerLabel name={h.player} /> : 'No handle'}
              note={shareText(h.maps, 'maps')}
              className="min-h-36"
            />
          </li>
        ))}
      </ul>
    </Block>
  )
}
