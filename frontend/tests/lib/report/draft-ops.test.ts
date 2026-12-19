import { expect, test } from 'vitest'
import {
  addOwnBlock,
  newBlockTitle,
  removeOwnBlock,
  resetSection,
  toggleHidden,
} from '@/lib/report/draft-ops'
import { ReportBlockKind, SlotKind, emptyDraft } from '@/lib/report/report-store'

const base = () => ({
  ...emptyDraft(),
  cover: ['a', 'own-1'],
  later: ['b'],
  hidden: ['a'],
  off: { a: ['k'], b: ['j'] },
  order: { a: ['x'], b: ['y'] },
  text: { 'a/t': 'one', 'ab/t': 'two', 'b/t': 'three' },
  own: { 'own-1': { kind: ReportBlockKind.note, title: 'N', text: '', items: [], map: '' } },
})

test('resetSection clears one section only', () => {
  const next = resetSection(base(), 'a')
  expect(next.hidden).toEqual([])
  expect(next.off).toEqual({ b: ['j'] })
  expect(next.order).toEqual({ b: ['y'] })
  expect(next.text).toEqual({ 'ab/t': 'two', 'b/t': 'three' })
})

test('toggleHidden flips', () => {
  expect(toggleHidden(base(), 'a').hidden).toEqual([])
  expect(toggleHidden(base(), 'b').hidden).toEqual(['a', 'b'])
})

test('removeOwnBlock drops it from own and both pages', () => {
  const next = removeOwnBlock(base(), 'own-1')
  expect(next.own).toEqual({})
  expect(next.cover).toEqual(['a'])
})

test('newBlockTitle by kind', () => {
  const titles = { poolLabel: 'agents' }
  expect(newBlockTitle(ReportBlockKind.list, titles)).toBe('Our agents')
  expect(newBlockTitle(ReportBlockKind.board, titles)).toBe('Plan')
  expect(newBlockTitle(ReportBlockKind.board, { ...titles, boardTitle: 'Comp' })).toBe('Comp')
})

test('addOwnBlock inserts after the anchor and copies board rows', () => {
  const rows = [{ id: 'r', label: 'R', kind: SlotKind.entity, max: 2, items: ['Jett'] }]
  const next = addOwnBlock(base(), {
    id: 'own-2',
    kind: ReportBlockKind.board,
    title: 'Plan',
    group: 'cover',
    after: 'a',
    placed: ['a', 'own-1'],
    rows,
  })
  expect(next.cover).toEqual(['a', 'own-2', 'own-1'])
  expect(next.own['own-2'].rows).toEqual(rows)
  expect(next.own['own-2'].rows?.[0].items).not.toBe(rows[0].items)
  const note = addOwnBlock(base(), {
    id: 'own-3',
    kind: ReportBlockKind.note,
    title: 'Notes',
    group: 'later',
    after: undefined,
    placed: ['b'],
    rows,
  })
  expect(note.later).toEqual(['b', 'own-3'])
  expect(note.own['own-3'].rows).toBeUndefined()
})
