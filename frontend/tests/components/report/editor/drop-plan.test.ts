import { expect, test } from 'vitest'
import {
  CANNOT_MOVE,
  fractionIn,
  planDrop,
  type DropInput,
} from '@/components/report/editor/drop-plan'
import type { Spot } from '@/components/report/editor/dnd'
import { ReportBlockKind, SlotKind, type OwnBlock } from '@/lib/report/report-store'

const block = (over: Partial<OwnBlock> = {}): OwnBlock => ({
  kind: ReportBlockKind.board,
  title: '',
  text: '',
  items: [],
  map: '',
  rows: [
    { id: 'r1', label: 'Row 1', kind: SlotKind.entity, max: 2, items: ['Jett', 'Sage'] },
    { id: 'r2', label: 'Row 2', kind: SlotKind.entity, max: 1, items: ['Omen'] },
    { id: 'r3', label: 'Row 3', kind: SlotKind.entity, max: 3, items: [] },
  ],
  ...over,
})

const input = (over: Partial<DropInput> = {}): DropInput => ({
  state: { own: { b: block() }, sections: ['a', 'b', 'c'], order: { s: ['x', 'y', 'z'] } },
  byKeys: false,
  leftBoard: () => true,
  miniAt: () => ({ x: 50, y: 25 }),
  miniBox: { left: 0, top: 0, width: 100, height: 100 },
  ...over,
})

const token = (row: string, index: number, name: string): Spot => ({
  type: 'token',
  block: 'b',
  row,
  label: row,
  index,
  name,
  kind: SlotKind.entity,
})

test('fractionIn centres without a point', () => {
  expect(fractionIn(undefined, { left: 0, top: 0, width: 10, height: 10 })).toEqual({
    x: 0.5,
    y: 0.5,
  })
  expect(fractionIn({ x: 15, y: 30 }, { left: 10, top: 20, width: 10, height: 20 })).toEqual({
    x: 0.5,
    y: 0.5,
  })
})

test('token dropped off the board is removed, over the board is refused', () => {
  const a = token('r1', 0, 'Jett')
  const removed = planDrop(a, undefined, input())
  expect(removed?.say).toBe('Jett removed from r1.')
  expect(removed?.own?.patch.rows?.[0].items).toEqual(['Sage'])
  expect(planDrop(a, undefined, input({ leftBoard: () => false }))).toEqual({ say: CANNOT_MOVE })
})

test('token dropped on its own place stays; on another kind of target does nothing', () => {
  const a = token('r1', 0, 'Jett')
  expect(planDrop(a, token('r1', 0, 'Jett'), input())?.say).toBe('Jett stays in r1, place 1.')
  expect(planDrop(a, { type: 'mini', block: 'b', label: 'm' }, input())).toBeUndefined()
})

test('token moves to another row, focusing it only by keyboard', () => {
  const a = token('r1', 0, 'Jett')
  const o: Spot = { type: 'row', block: 'b', row: 'r3', label: 'Row 3', kind: SlotKind.entity }
  const mouse = planDrop(a, o, input())
  expect(mouse?.say).toBe('Jett: Row 3, 1 of 1.')
  expect(mouse?.focus).toBeUndefined()
  expect(mouse?.own?.patch.rows?.[2].items).toEqual(['Jett'])
  expect(planDrop(a, o, input({ byKeys: true }))?.focus).toEqual({
    block: 'b',
    row: 'r3',
    name: 'Jett',
  })
})

test('token moving into a full row says it cannot', () => {
  const a = token('r1', 0, 'Jett')
  const o: Spot = { type: 'row', block: 'b', row: 'r2', label: 'Row 2', kind: SlotKind.entity }
  expect(planDrop(a, o, input())).toEqual({ say: CANNOT_MOVE })
})

test('pin dropped off the map is removed, on a map it is placed', () => {
  const state = {
    own: {
      m: block({
        pins: [
          { name: 'A', x: 0, y: 0 },
          { name: 'B', x: 1, y: 1 },
        ],
      }),
    },
    order: {},
    sections: [],
  }
  const a: Spot = { type: 'pin', block: 'm', index: 0, name: 'A', label: 'A' }
  const removed = planDrop(a, undefined, input({ state }))
  expect(removed?.say).toBe('A removed from the map.')
  expect(removed?.own?.patch.pins).toEqual([{ name: 'B', x: 1, y: 1 }])
  const placed = planDrop(a, { type: 'mini', block: 'm', label: 'm' }, input({ state }))
  expect(placed?.say).toBe('A placed on the map.')
  expect(placed?.own?.patch.pins?.[0]).toEqual({ name: 'A', x: 0.5, y: 0.25 })
})

test('copy dropped nowhere goes back; onto a map it becomes a pin', () => {
  const a: Spot = { type: 'copy', label: 'Jett', name: 'Jett', kind: SlotKind.entity }
  expect(planDrop(a, undefined, input())?.say).toBe('Jett put back where it was.')
  const placed = planDrop(a, { type: 'mini', block: 'b', label: 'm' }, input())
  expect(placed?.own?.patch.pins).toEqual([{ name: 'Jett', x: 0.5, y: 0.25 }])
})

test('copy onto a copy in the same list reorders, same key stays', () => {
  const copy = (key: string): Spot => ({
    type: 'copy',
    label: key,
    list: 'l',
    keys: ['x', 'y', 'z'],
    section: 's',
    key,
  })
  expect(planDrop(copy('x'), copy('x'), input())?.say).toBe('x stays in place.')
  const moved = planDrop(copy('x'), copy('z'), input())
  expect(moved?.order).toEqual({ section: 's', stored: ['y', 'z', 'x'] })
  expect(moved?.say).toBe('x: place 3 of 3.')
  const noList: Spot = { type: 'copy', label: 'x', key: 'x' }
  expect(planDrop(noList, copy('z'), input())).toBeUndefined()
})

test('copy onto a row adds the token with its badge, refuses a full row', () => {
  const a: Spot = { type: 'copy', label: 'Raze', name: 'Raze', kind: SlotKind.entity, badge: '3/5' }
  const row = (id: string): Spot => ({
    type: 'row',
    block: 'b',
    row: id,
    label: id,
    kind: SlotKind.entity,
  })
  const added = planDrop(a, row('r3'), input())
  expect(added?.say).toBe('Raze: Row 3, 1 of 1.')
  expect(added?.own?.patch.rows?.[2].badges).toEqual({ Raze: '3/5' })
  expect(planDrop(a, row('r2'), input())).toEqual({ say: CANNOT_MOVE })
})

test('moves a section onto the place of another and adds a palette block before one', () => {
  const at = (id: string) => ({ type: 'section', id, label: id }) as const
  const fresh = { type: 'new', label: 'Text', kind: 'note' } as const
  expect(planDrop(at('c'), at('a'), input())?.sections).toEqual(['c', 'a', 'b'])
  expect(planDrop(at('c'), undefined, input())?.sections).toBeUndefined()
  expect(planDrop(fresh, at('b'), input())?.add).toEqual({ spot: fresh, before: 'b' })
  expect(planDrop(fresh, { type: 'sheet', label: '' }, input())?.add?.before).toBeUndefined()
  expect(planDrop(fresh, undefined, input())?.add).toBeUndefined()
})
