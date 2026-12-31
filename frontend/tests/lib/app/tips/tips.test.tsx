import { cleanup, render, screen } from '@testing-library/react'
import { createRef, type Ref } from 'react'
import { afterEach, expect, it } from 'vitest'
import { cardOf, tipOn } from '@/lib/app/tips/tips'
import type { TipData } from '@/lib/stats/tip'

afterEach(cleanup)

type RowProps = { tip?: TipData; at: Ref<HTMLParagraphElement> }

const Row = ({ tip, at }: RowProps) => <p {...tipOn(tip, at)}>row</p>

it('keeps the second ref when there is no tip', () => {
  const at = createRef<HTMLParagraphElement>()
  render(<Row at={at} />)
  expect(at.current).toBe(screen.getByText('row'))
  expect(at.current!.hasAttribute('data-tip')).toBe(false)
})

it('keeps a card from mount, over a new render, until it is gone', () => {
  const at = createRef<HTMLParagraphElement>()
  const { rerender, unmount } = render(<Row at={at} tip={{ title: 'Jett', value: '39%' }} />)
  const row = screen.getByText('row')
  expect(row.dataset.tip).toBe('Jett\n39%')
  expect(cardOf(row)?.value).toBe('39%')
  rerender(<Row at={at} tip={{ title: 'Jett', value: '40%' }} />)
  expect(cardOf(row)?.value).toBe('40%')
  expect(at.current).toBe(row)
  unmount()
  expect(cardOf(row)).toBeUndefined()
  expect(at.current).toBeNull()
})

it('leaves a ref spread before it alone', () => {
  const ref = () => {}
  expect({ ref, ...tipOn('Drag to move') }.ref).toBe(ref)
  expect({ ref, ...tipOn(undefined) }.ref).toBe(ref)
})
