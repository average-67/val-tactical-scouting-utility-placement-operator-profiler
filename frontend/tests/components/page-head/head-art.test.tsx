import { act, fireEvent, render } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { HeadPicture } from '@/lib/app/head-picture'

const now = vi.hoisted(() => ({ art: undefined as HeadPicture | undefined }))
vi.mock('@/hooks/use-head-art', () => ({ useHeadArt: () => now.art }))
vi.mock('@/components/page-head/head-mask', () => ({ followMask: () => () => {} }))

import { HeadArt } from '@/components/page-head/head-art'

const onPick = vi.fn()
const SLICES: HeadPicture = {
  id: 'a,b',
  slices: ['a', 'b'].map((id) => ({ id, image: `/${id}.webp`, tip: `${id}, won 3 of 4 games` })),
  onPick,
}
const PICKED: HeadPicture = { id: 'a', pictures: [{ image: '/a-big.webp' }], onPick }

const show = async (art?: HeadPicture) => {
  now.art = art
  const view = render(<HeadArt />)
  await act(async () => {})
  return view
}
const shown = (box: HTMLElement) => box.innerHTML.match(/\/[a-z-]+\.webp/g)

beforeEach(() => onPick.mockClear())

it('a click on a slice picks it, and a click on the whole picture goes back', async () => {
  const { container, unmount } = await show(SLICES)
  fireEvent.click(container.querySelector('[data-tip^="b,"]')!)
  expect(onPick).toHaveBeenLastCalledWith('b')
  unmount()
  const { container: whole } = await show(PICKED)
  fireEvent.click([...whole.querySelectorAll('button')].at(-1)!)
  expect(onPick).toHaveBeenLastCalledWith()
})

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

it('is out of the way of the keyboard', async () => {
  const { container } = await show(SLICES)
  for (const b of container.querySelectorAll('button')) expect(b.tabIndex).toBe(-1)
  expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true')
})
