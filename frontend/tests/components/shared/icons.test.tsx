import { readFileSync } from 'node:fs'
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { BuyCard } from '@/components/economy/buy-card'
import { GunCard } from '@/components/operator/gun-card'
import { PictureTile } from '@/components/shared/hero'
import { GunArt } from '@/components/shared/icons'

it('turns a gun under the pointer on cards that open no page too', () => {
  const css = readFileSync('src/styles/widgets.css', 'utf8')
  const turners = css.match(/:is\(([^)]+)\):is\(:hover, :focus-visible\) \.turn \{/)![1]
  const { container } = render(
    <>
      <PictureTile
        name="After a won pistol"
        call={{ title: 'Force buy', value: '85%', sample: '', art: <GunArt gun="spectre" /> }}
      />
      <BuyCard title="Full buy" gun="vandal" tip="Team loadout">
        Rounds won
      </BuyCard>
      <GunCard gun="phantom" />
    </>,
  )
  const guns = [...container.querySelectorAll('img.turn')]
  expect(guns).toHaveLength(3)
  expect(guns.filter((gun) => !gun.closest(turners))).toEqual([])
})
