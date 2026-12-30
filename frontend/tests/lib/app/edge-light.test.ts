import { expect, it } from 'vitest'
import { followEdge } from '@/lib/app/edge-light'

const tileAt = (x: number, y: number, width: number, height: number) => {
  const root = document.createElement('div')
  root.innerHTML = '<section class="tile"><b>48%</b></section><p>no tile</p>'
  const tile = root.querySelector<HTMLElement>('.tile')!
  tile.getBoundingClientRect = () => new DOMRect(x, y, width, height)
  followEdge(root)
  return (on: string, clientX: number, clientY: number, type = 'pointermove') => {
    const e = new MouseEvent(type, { clientX, clientY, bubbles: true })
    root.querySelector(on)!.dispatchEvent(e)
    return ['--mx', '--my', '--edge'].map((k) => tile.style.getPropertyValue(k))
  }
}

it('tells the tile under the pointer where the pointer is and how far the nearest edge', () => {
  const move = tileAt(100, 90, 300, 200)
  expect(move('p', 130, 95)).toEqual(['', '', ''])
  expect(move('b', 130, 95)).toEqual(['30px', '5px', '5px'])
  expect(move('b', 390, 190)).toEqual(['290px', '100px', '10px'])
})

it('knows the place when a scroll brings the tile under a still pointer', () => {
  const move = tileAt(100, 90, 300, 200)
  expect(move('b', 130, 95, 'pointerover')).toEqual(['30px', '5px', '5px'])
})

it('leaves out an edge that is off the screen, so the light reaches one that is seen', () => {
  const move = tileAt(100, -500, 600, innerHeight + 900)
  expect(move('b', 400, 20)).toEqual(['300px', '520px', '300px'])
  expect(move('b', 400, innerHeight - 5)[2]).toBe('300px')
})
