import { Block } from '@/components/shared/layout/block'
import { PairTable } from '@/components/shared/charts/pair-table'
import { useLinks } from '@/hooks/address/use-links'
import { shareCard } from '@/lib/stats/tip-cards'
import type { DetailPlayer, Player } from '@/api/generated'
import { tradePair } from './fights-data'

type TradeGridBlockProps = { lineup: Player[]; five: DetailPlayer[] }

export function TradeGridBlock({ lineup, five }: TradeGridBlockProps) {
  const links = useLinks()
  const seen = lineup.filter(({ name }) => lineup.some((mate) => tradePair(five, name, mate.name)))
  if (seen.length < 3 || !five.some((p) => p.trades.length)) return null
  const faces = seen.map(({ name, agents }) => ({
    name,
    agent: agents[0]?.agent,
    link: links.player(name),
  }))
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
        rows={faces}
        cols={faces}
        pairOf={(row, col) => {
          const pair = tradePair(five, row, col)
          return (
            pair && {
              ...pair,
              tips: [
                shareCard(`${row} traded ${col}`, pair.left, { unit: 'deaths' }),
                shareCard(`${col} traded ${row}`, pair.right, { unit: 'deaths' }),
              ],
            }
          )
        }}
      />
    </Block>
  )
}
