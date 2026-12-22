import { expect, test } from 'vitest'
import {
  addOwnBlock,
  blankDraft,
  copyOwnBlock,
  newBlockTitle,
  removeOwnBlock,
  resetSection,
  toggleHidden,
} from '@/lib/report/draft-ops'
import { ReportBlockKind, SlotKind, emptyDraft } from '@/lib/report/report-store'

const base = () => ({
  ...emptyDraft(),
  sections: ['a', 'own-1', 'b'],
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

test('removeOwnBlock drops it from own and the sheet', () => {
  const next = removeOwnBlock(base(), 'own-1')
  expect(next.own).toEqual({})
  expect(next.sections).toEqual(['a', 'b'])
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
    after: 'a',
    placed: ['a', 'own-1'],
    rows,
  })
  expect(next.sections).toEqual(['a', 'own-2', 'own-1'])
  expect(next.own['own-2'].rows).toEqual(rows)
  expect(next.own['own-2'].rows?.[0].items).not.toBe(rows[0].items)
  const note = addOwnBlock(base(), {
    id: 'own-3',
    kind: ReportBlockKind.note,
    title: 'Notes',
    after: undefined,
    placed: ['b'],
    rows,
  })
  expect(note.sections).toEqual(['b', 'own-3'])
  expect(note.own['own-3'].rows).toBeUndefined()
})

test('copyOwnBlock puts a copy after the block with its width', () => {
  const d = { ...base(), size: { 'own-1': 3 } }
  const next = copyOwnBlock(d, 'own-1', 'own-9', d.sections)
  expect(next.sections).toEqual(['a', 'own-1', 'own-9', 'b'])
  expect(next.own['own-9'].title).toBe('N')
  expect(next.size['own-9']).toBe(3)
})

test('blankDraft takes every section off and keeps the edited texts', () => {
  const next = blankDraft(base(), ['a', 'b'])
  expect(next.hidden).toEqual(['a', 'b'])
  expect(next.own).toEqual({})
  expect(next.text).toEqual(base().text)
})
