import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { PictureTile } from '@/components/shared/cards/hero'

afterEach(cleanup)

it('keeps a card beside a sample that is a count', () => {
  const call = { title: 'Jett', value: '39%', sample: '12/31 maps', art: null }
  const { container } = render(
    <PictureTile name="Picked" call={{ ...call, tip: { title: 'Jett', value: '39%' } }} />,
  )
  expect(container.querySelector<HTMLElement>('[data-tip]')!.dataset.tip).toBe(
    'Jett\n39%, 12/31 maps',
  )
})
