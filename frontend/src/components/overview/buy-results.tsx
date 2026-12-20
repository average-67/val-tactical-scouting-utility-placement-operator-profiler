import type { OverviewOut } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'

type BuyResultsBlockProps = { o: OverviewOut }

// The pistol chain as three bars, each over its own base: a round either holds on or it does not.
export function BuyResultsBlock({ o }: BuyResultsBlockProps) {
  if (!o.pistol) return null
  const { pistol, conversion, bonus } = o.pistol
  return (
    <Block
      className="mt-4"
      title="Pistol rounds and what follows"
      sub="Pistol: the first round of each half. Next round: won after a pistol win. Round after: won after a converted pistol. Overtime rounds are left out: in overtime every player resets to 5,000 credits."
    >
      <BarList
        refName="even split"
        items={[
          { key: 'pistol', label: 'Pistol won', share: pistol, ref: 50 },
          { key: 'conversion', label: 'Next round won', share: conversion, ref: 50 },
          { key: 'bonus', label: 'Round after won', share: bonus, ref: 50 },
        ]}
      />
    </Block>
  )
}
