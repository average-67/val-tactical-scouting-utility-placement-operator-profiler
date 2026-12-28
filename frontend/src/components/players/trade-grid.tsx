import type { Player } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { PairTable } from '@/components/shared/pair-table'
import { live, shareText } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'
import { tradeNames, tradePair } from './fights-data'

type TradeGridBlockProps = { players: Player[]; roster: Player[] }

export function TradeGridBlock({ players, roster }: TradeGridBlockProps) {
  if (!players.some((p) => p.trades.some((t) => live(t.traded)))) return null
  const face = (name: string) => ({
    name,
    agent: roster.find((p) => p.name === name)?.agents[0]?.agent,
  })
  return (
    <Block
      mark="skull"
      title="Trades"
      lead="Left number: how often the player on the left traded the one on top. Right number: the other way. The bigger one is filled."
      sub="A trade: a teammate kills the killer within 5 s. The percent is out of the other player's deaths."
    >
      <PairTable
        caption="How often the players trade each other's deaths"
        corner={['Left', 'Top']}
        rows={players.map((p) => face(p.name))}
        cols={tradeNames(players).map(face)}
        pairOf={(row, col) => {
          const pair = tradePair(roster, row, col)
          return (
            pair && {
              ...pair,
              tip: tip(
                `${row} and ${col}`,
                `${row} traded ${col}: ${shareText(pair.left, 'deaths')}`,
                `${col} traded ${row}: ${shareText(pair.right, 'deaths')}`,
              ),
            }
          )
        }}
      />
    </Block>
  )
}
