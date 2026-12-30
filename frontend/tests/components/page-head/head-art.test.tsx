import { act, render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { HeadPicture } from '@/lib/app/head-picture'
import { cardOf } from '@/lib/app/tips'
import { shareCard } from '@/lib/stats/tip-cards'

const now = vi.hoisted(() => ({ art: undefined as HeadPicture | undefined }))
vi.mock('@/hooks/use-head-art', () => ({ useHeadArt: () => now.art }))
vi.mock('@/components/page-head/head-mask', () => ({ followMask: () => () => {} }))

import { HeadArt } from '@/components/page-head/head-art'

const SLICES: HeadPicture = {
  id: 'a,b',
  slices: ['a', 'b'].map((id) => ({
    id,
    image: `/${id}.webp`,
    tip: shareCard(id, { count: 9, total: 12 }),
  })),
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
  expect(container.querySelector('[data-tip^="b"]')).toBeTruthy()
  expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true')
})

it('shows the slice itself in its card', async () => {
  const { container } = await show(SLICES)
  const card = cardOf(container.querySelector('[data-tip^="b"]')!)!
  expect(card).toMatchObject({ title: 'b', value: '75%' })
  const { container: picture } = render(card.picture)
  expect(shown(picture)).toEqual(['/b.webp'])
})
