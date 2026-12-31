import { type GunFrom, GunSource } from '@/api/generated'
import { BarList } from '@/components/shared/charts/bars'
import { Block } from '@/components/shared/layout/block'

const NAME: Record<GunSource, string> = {
  [GunSource.bought]: 'Bought',
  [GunSource.kept]: 'Kept',
  [GunSource.dropped]: 'From a teammate, bought',
  [GunSource.passed]: 'From a teammate, kept',
}

const HINT: Record<GunSource, string> = {
  [GunSource.bought]: 'The player paid for it',
  [GunSource.kept]: 'The player had it at the end of the round before',
  [GunSource.dropped]: 'A teammate paid for it and dropped it',
  [GunSource.passed]: 'A teammate had it at the end of the round before',
}

type GunSourcesBlockProps = { guns: GunFrom[] }

export function GunSourcesBlock({ guns }: GunSourcesBlockProps) {
  if (guns.length === 0) return null
  return (
    <Block
      mark="credits"
      title="Where do their guns come from?"
      lead="Past the league line at Kept: they save guns more than others."
      sub="Rifles, snipers and other main guns held when the buy phase ends. Read from the credits, so a few stay unknown and are left out."
      few="guns"
    >
      <BarList
        unit="guns"
        stacked
        items={guns.map((g) => ({
          key: g.source,
          label: NAME[g.source],
          hint: HINT[g.source],
          share: g.guns,
          ref: g.league,
        }))}
      />
    </Block>
  )
}
