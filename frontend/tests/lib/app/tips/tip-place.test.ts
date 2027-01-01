import { expect, it } from 'vitest'
import { placeOnMap, placeTip } from '@/lib/app/tips/tip-place'

const view = { width: 800, height: 600 }
const bubble = { width: 200, height: 100 }
const at = (left: number, top: number, width = 40, height = 20) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
})

it('stands centred over the target, 12 px from every edge', () => {
  expect(placeTip({ target: at(400, 300), bubble, view })).toEqual({
    left: 320,
    top: 192,
    side: 'above',
  })
  expect(placeTip({ target: at(0, 300), bubble, view }).left).toBe(12)
  expect(placeTip({ target: at(780, 300), bubble, view }).left).toBe(588)
})

it('goes below without room above, and to the roomier side when neither fits', () => {
  expect(placeTip({ target: at(400, 40), bubble, view })).toMatchObject({ top: 68, side: 'below' })
  const tall = { width: 200, height: 580 }
  expect(placeTip({ target: at(400, 100), bubble: tall, view })).toMatchObject({
    top: 12,
    side: 'below',
  })
})

it('hangs over the mouse as a card, so the mouse gets onto it straight up', () => {
  const beside = true
  expect(
    placeTip({ target: at(100, 300), bubble, view, point: { x: 120, y: 310 }, beside }).left,
  ).toBe(106)
  expect(
    placeTip({ target: at(700, 300), bubble, view, point: { x: 720, y: 310 }, beside }).left,
  ).toBe(534)
  expect(placeTip({ target: at(100, 300), bubble, view, point: { x: 500, y: 310 } }).left).toBe(20)
})

it('stands beside the mouse where a high card has no room over or under it', () => {
  const tall = { width: 200, height: 560 }
  const place = (x: number) =>
    placeTip({ target: at(x, 300), bubble: tall, view, point: { x, y: 310 }, beside: true }).left
  expect([place(120), place(720)]).toEqual([134, 506])
})

it('stands beside a mark on a map, and over or under it when it is too wide', () => {
  const map = { width: 300, height: 300 }
  const small = { width: 100, height: 60 }
  expect(placeOnMap({ x: 100, y: 150 }, small, map)).toEqual({ left: 114, top: 120 })
  expect(placeOnMap({ x: 250, y: 10 }, small, map)).toEqual({ left: 136, top: 4 })
  const wide = { width: 280, height: 100 }
  expect(placeOnMap({ x: 100, y: 200 }, wide, map)).toEqual({ left: 4, top: 76 })
  expect(placeOnMap({ x: 100, y: 60 }, wide, map)).toEqual({ left: 4, top: 84 })
})

it('keeps near the mouse on a high target and on a wide one', () => {
  const target = at(100, 0, 40, 600)
  expect(placeTip({ target, bubble, view, point: { x: 120, y: 400 } }).top).toBe(232)
  const row = at(20, 300, 760)
  expect(placeTip({ target: row, bubble, view, point: { x: 600, y: 310 } }).left).toBe(500)
  expect(placeTip({ target: row, bubble, view }).left).toBe(300)
})

it('stands beside what the keyboard is on where a high card would cover it', () => {
  const tall = { width: 200, height: 560 }
  const left = (x: number, width?: number) =>
    placeTip({ target: at(x, 300, width), bubble: tall, view }).left
  expect([left(100), left(700), left(20, 760)]).toEqual([148, 492, 300])
})

it('goes to the name the keyboard is on where it has no room at the whole column', () => {
  const column = at(300, 50, 120, 500)
  const focus = at(340, 300)
  expect(placeTip({ target: column, focus, bubble, view })).toMatchObject({ top: 192, left: 260 })
  const row = at(300, 300)
  expect(placeTip({ target: row, focus: at(310, 305), bubble, view }).top).toBe(192)
})
