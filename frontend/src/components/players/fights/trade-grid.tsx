import { Block } from '@/components/shared/layout/block'
import { PairTable } from '@/components/shared/charts/pair-table'
import { NoDetail } from '@/components/players/no-detail'
import { useLinks } from '@/hooks/address/use-links'
import { shareCard } from '@/lib/stats/tip-cards'
import type { DetailPlayer, Player } from '@/api/generated'
import { tradePair } from './fights-data'

type TradeGridBlockProps = { lineup: Player[]; five: DetailPlayer[] }

export function TradeGridBlock({ lineup, five }: TradeGridBlockProps) {
  const links = useLinks()
  if (!five.some((p) => p.trades.length)) return null
  const faces = five.map(({ name, agent, current }) => ({
    name,
    agent: agent ?? undefined,
    former: !current,
    link: current ? links.player(name) : undefined,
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
      <NoDetail
        lineup={lineup}
        shown={five.map((p) => p.name)}
        former={five.some((p) => !p.current)}
      />
    </Block>
  )
}
