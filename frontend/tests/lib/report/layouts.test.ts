import { expect, it } from 'vitest'
import { applyLayout, layoutOf, type ReadyLayout } from '@/lib/report/layouts'
import { type Draft, emptyDraft } from '@/lib/report/report-store'

const KNOWN = ['calls', 'lineup', 'plan']
const LAYOUTS: ReadyLayout[] = [
  { id: 'full', label: 'Full' },
  { id: 'page', label: 'One page', sections: ['calls', 'plan'], size: { plan: 3 } },
]
const [full, page] = LAYOUTS

it('shows only the blocks of the layout, at its widths', () => {
  const d = applyLayout(emptyDraft(), page, KNOWN)
  expect(d.hidden).toEqual(['lineup'])
  expect(d.size).toEqual({ plan: 3 })
  expect(layoutOf(d, LAYOUTS, KNOWN)).toBe('page')
  expect(applyLayout(d, full, KNOWN)).toEqual(emptyDraft())
})

it("keeps the coach's own blocks, texts and cover", () => {
  const mine: Draft = {
    ...emptyDraft(),
    own: { mine: { kind: 'note', title: 'Notes', text: 'x', items: [], map: '' } },
    size: { mine: 2, lineup: 3 },
    hidden: ['cover:sign', 'calls'],
    text: { 'calls/title': 'Watch this' },
  }
  const d = applyLayout(mine, page, KNOWN)
  expect(d.own).toEqual(mine.own)
  expect(d.text).toEqual(mine.text)
  expect(d.size).toEqual({ mine: 2, plan: 3 })
  expect(d.hidden).toEqual(['cover:sign', 'lineup'])
})

it('names no layout for a sheet the coach put together', () => {
  expect(layoutOf({ ...emptyDraft(), hidden: ['calls'] }, LAYOUTS, KNOWN)).toBeUndefined()
  expect(layoutOf(emptyDraft(), LAYOUTS, KNOWN)).toBe('full')
})
