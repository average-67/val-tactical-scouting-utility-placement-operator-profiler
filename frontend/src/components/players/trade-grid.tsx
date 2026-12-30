import { Block } from '@/components/shared/layout'
import { PairTable } from '@/components/shared/pair-table'
import { useLinks } from '@/hooks/use-links'
import { pairCard } from '@/lib/stats/tip-cards'
import { type Fought, tradeNames, tradePair } from './fights-data'

type TradeGridBlockProps = { players: Fought[]; roster: Fought[] }

export function TradeGridBlock({ players, roster }: TradeGridBlockProps) {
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
              tip: pairCard(
                `${row} and ${col}`,
                [
                  { name: `${row} traded ${col}`, share: pair.left },
                  { name: `${col} traded ${row}`, share: pair.right },
                ],
                { unit: 'deaths' },
              ),
            }
          )
        }}
      />
    </Block>
  )
}
