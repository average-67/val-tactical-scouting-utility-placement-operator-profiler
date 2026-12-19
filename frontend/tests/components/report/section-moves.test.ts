import { expect, test } from 'vitest'
import {
  groupName,
  placeMessage,
  planSectionDrop,
  stepLists,
} from '@/components/report/section-moves'

const lists = () => ({ cover: ['a', 'o'], later: ['b', 'c'] })

test('placeMessage names the page and place', () => {
  expect(groupName('cover')).toBe('Cover page')
  expect(placeMessage('Beta', lists(), 'c')).toBe('Beta: Later pages, 2 of 2.')
})

test('stepLists moves inside a page, own blocks cross pages', () => {
  expect(stepLists(lists(), { id: 'b', group: 'later', own: false, by: 1 })).toEqual({
    cover: ['a', 'o'],
    later: ['c', 'b'],
  })
  expect(stepLists(lists(), { id: 'o', group: 'cover', own: true, by: 1 })).toEqual({
    cover: ['a'],
    later: ['o', 'b', 'c'],
  })
})

test('planSectionDrop stays, refuses or moves', () => {
  const l = lists()
  expect(planSectionDrop(l, { id: 'a', overId: undefined, own: false, title: 'Alpha' }).say).toBe(
    'Alpha stays where it was.',
  )
  expect(planSectionDrop(l, { id: 'a', overId: 'a', own: false, title: 'Alpha' }).say).toBe(
    'Alpha stays where it was.',
  )
  expect(planSectionDrop(l, { id: 'a', overId: 'b', own: false, title: 'Alpha' })).toEqual({
    say: 'Alpha stays on its page: only your own blocks move between the cover and the later pages.',
  })
  const moved = planSectionDrop(l, { id: 'a', overId: 'o', own: false, title: 'Alpha' })
  expect(moved.lists).toEqual({ cover: ['o', 'a'], later: ['b', 'c'] })
  expect(moved.say).toBe('Alpha: Cover page, 2 of 2.')
})
