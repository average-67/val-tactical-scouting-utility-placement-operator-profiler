import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { grown, rem, ungrown } from '@/lib/app/grow'

type Size = [width: number, height: number]

const start = new Function(readFileSync('public/display.js', 'utf8'))
const root = document.documentElement

const see = (monitor: Size, room: Size) => {
  vi.stubGlobal('screen', { width: monitor[0], height: monitor[1] })
  vi.stubGlobal('innerWidth', room[0])
  vi.stubGlobal('innerHeight', room[1])
}
const grow = () => Number(root.style.getPropertyValue('--grow'))

beforeEach(() => localStorage.setItem('theme', 'dark'))

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  root.removeAttribute('style')
})

it.each<[string, Size, Size, number]>([
  ['a phone', [375, 812], [375, 660], 1],
  ['Full HD', [1920, 1080], [1920, 945], 1],
  ['2560 by 1440', [2560, 1440], [2560, 1305], 4 / 3],
  ['a wide monitor', [3440, 1440], [3440, 1305], 4 / 3],
  ['4K', [3840, 2160], [3840, 2025], 2],
  ['a low window on 4K', [3840, 2160], [3840, 700], 1],
])('fits the page to %s', (_, monitor, room, by) => {
  see(monitor, room)
  start()
  expect(grow()).toBeCloseTo(by)
})

it('follows the window', () => {
  see([3840, 2160], [3840, 2025])
  start()
  see([3840, 2160], [1900, 2025])
  dispatchEvent(new Event('resize'))
  expect(grow()).toBeCloseTo(1900 / 1700)
})

it('follows the window to another monitor', () => {
  see([3840, 2160], [1900, 1000])
  const screen = Object.assign(new EventTarget(), { width: 3840, height: 2160 })
  vi.stubGlobal('screen', screen)
  start()
  expect(grow()).toBeCloseTo(1000 / 900)
  const resized = vi.fn()
  addEventListener('resize', resized, { once: true })
  Object.assign(screen, { width: 1920, height: 1080 })
  screen.dispatchEvent(new Event('change'))
  expect(grow()).toBe(1)
  expect(resized).toHaveBeenCalled()
})

const firefox = (ratio: number, monitor: Size) => {
  vi.stubGlobal('mozInnerScreenX', 0)
  vi.stubGlobal('devicePixelRatio', ratio)
  see(monitor, monitor)
}

it('leaves the zoom of Firefox alone, which counts it into the screen', () => {
  firefox(0.5, [3840, 2160])
  start()
  expect(grow()).toBe(1)
})

it('lets Firefox zoom out on a monitor that the system scales', () => {
  firefox(1.5, [2560, 1440])
  start()
  expect(grow()).toBeCloseTo(4 / 3)
  firefox(1.2, [3200, 1800])
  dispatchEvent(new Event('resize'))
  expect(grow()).toBeCloseTo(4 / 3)
})

it('takes the scale of the next monitor in Firefox', () => {
  firefox(1.5, [1280, 720])
  start()
  expect(grow()).toBe(1)
  firefox(1, [2560, 1440])
  dispatchEvent(new Event('resize'))
  expect(grow()).toBeCloseTo(4 / 3)
})

it('turns sizes into rem and measured boxes back', () => {
  expect(rem(24)).toBe('1.5rem')
  expect(grown()).toBe(1)
  root.style.fontSize = '32px'
  expect(grown()).toBe(2)
  expect(ungrown(new DOMRect(20, 40, 200, 100))).toMatchObject({
    x: 10,
    y: 20,
    width: 100,
    height: 50,
  })
})
