import { Block } from '@/components/shared/layout/block'
import { PairTable } from '@/components/shared/charts/pair-table'
import { NoDetail } from '@/components/players/no-detail'
import { useLinks } from '@/hooks/address/use-links'
import { shareCard } from '@/lib/stats/tip-cards'
import { type Fought, tradeNames, tradePair } from './fights-data'

type TradeGridBlockProps = { players: Fought[]; roster: Fought[]; without: string[] }

export function TradeGridBlock({ players, roster, without }: TradeGridBlockProps) {
  const links = useLinks()
  const cols = tradeNames(players, roster)
  if (!players.some((p) => cols.some((mate) => tradePair(roster, p.name, mate)))) return null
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
        cols={cols.map(face)}
        linkOf={(name) => links.player(name)}
        pairOf={(row, col) => {
          const pair = tradePair(roster, row, col)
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
      <NoDetail names={without} />
    </Block>
  )
}
