import { act, render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { HeadPicture } from '@/lib/app/head-picture'
import { cardOf } from '@/lib/app/tips'
import { tipText } from '@/lib/stats/tip'

const now = vi.hoisted(() => ({ art: undefined as HeadPicture | undefined }))
vi.mock('@/hooks/use-head-art', () => ({ useHeadArt: () => now.art }))
vi.mock('@/components/page-head/head-mask', () => ({ followMask: () => () => {} }))

import { HeadArt } from '@/components/page-head/head-art'

const SLICES: HeadPicture = {
  id: 'a,b',
  slices: ['a', 'b'].map((id) => ({ id, image: `/${id}.webp`, tip: `${id}, won 3/4 games` })),
}
const PICKED: HeadPicture = { id: 'a', pictures: [{ image: '/a-big.webp' }] }

const show = async (art?: HeadPicture) => {
  now.art = art
  const view = render(<HeadArt />)
  await act(async () => {})
  return view
}
const shown = (box: HTMLElement) => box.innerHTML.match(/\/[a-z-]+\.webp/g)

it('keeps the last picture until the next one is known', async () => {
  const { unmount } = await show(PICKED)
  unmount()
  const { container, rerender } = await show(undefined)
  expect(shown(container)).toEqual(['/a-big.webp'])
  now.art = SLICES
  rerender(<HeadArt />)
  await act(async () => {})
  expect(shown(container)).toEqual(['/a-big.webp', '/a.webp', '/b.webp'])
})

it('goes over from the picture of the page before', async () => {
  const { unmount } = await show(PICKED)
  unmount()
  const { container } = await show(SLICES)
  expect(shown(container)).toEqual(['/a-big.webp', '/a.webp', '/b.webp'])
})

it('is a picture with notes, with nothing to press', async () => {
  const { container } = await show(SLICES)
  expect(container.querySelectorAll('button, a, [tabindex]')).toHaveLength(0)
  expect(container.querySelector('[data-tip^="b,"]')).toBeTruthy()
  expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true')
})

it('draws a record as a card with its picture, its sample and both sides', async () => {
  const slices = [
    { id: 'a', image: '/a.webp', tip: 'Haven\nWon: 63% (5/8 maps)' },
    {
      id: 'b',
      image: '/b.webp',
      tip: 'Bind\nC9: won 25% (1/4 maps), fewer than 8\nG2: has not played it',
    },
  ]
  const { container } = await show({ id: 'a,b', slices })
  const [one, two] = [...container.querySelectorAll('[data-tip]')].map((e) => cardOf(e)!)
  expect(one).toMatchObject({ sub: 'Maps won', value: '63%', count: '5/8 maps', few: false })
  expect(tipText(two!)).toBe(
    'Bind\nMaps won\nC9: 25% (1/4 maps), fewer than 8\nG2: has not played it\nFaded: fewer than 8 maps',
  )
})
