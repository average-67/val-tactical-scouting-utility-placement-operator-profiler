import { fireEvent } from '@testing-library/react'
import type { AnyRouter } from '@tanstack/react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { isHeld, keepPlaces } from '@/lib/app/motion/hold-place'
import { keepChoices } from '@/lib/app/kept/kept'

const watched = new Set<() => void>()
const grow = () => watched.forEach((seen) => seen())
globalThis.ResizeObserver = class {
  seen: () => void
  constructor(seen: ResizeObserverCallback) {
    this.seen = () => seen([], this)
  }
  observe() {
    watched.add(this.seen)
    this.seen()
  }
  unobserve() {}
  disconnect() {
    watched.delete(this.seen)
  }
}

const scroll = vi.fn()
const at = (address: string) => {
  const [key, hash = ''] = address.split('#')
  return { state: { __TSR_key: key }, hash }
}

function open() {
  const on: Record<string, (event: object) => void> = {}
  const subscribe = (type: string, run: (event: object) => void) => {
    on[type] = run
    return () => {}
  }
  const router = { subscribe } as unknown as Pick<AnyRouter, 'subscribe'>
  keepPlaces(router)
  keepChoices(router)
  return (from: string, to: string) => {
    on.onBeforeLoad({ fromLocation: at(from) })
    window.history.replaceState(at(to).state, '')
    on.onRendered({ toLocation: at(to) })
  }
}

beforeEach(() => {
  scroll.mockClear()
  vi.stubGlobal('scrollTo', scroll)
})
afterEach(() => {
  fireEvent.wheel(window)
  vi.unstubAllGlobals()
})

it('goes back to the place the reader left, and stays there while the page grows', () => {
  const go = open()
  vi.stubGlobal('scrollY', 900)
  go('start', 'habits')
  expect(scroll).not.toHaveBeenCalled()
  vi.stubGlobal('scrollY', 40)
  go('habits', 'start')
  grow()
  expect(scroll.mock.calls).toEqual([
    [0, 900],
    [0, 900],
  ])
})

it('lets go when the reader moves, and when the next page opens', () => {
  const go = open()
  vi.stubGlobal('scrollY', 900)
  go('start', 'habits')
  go('habits', 'start')
  fireEvent.wheel(window)
  expect(isHeld()).toBe(false)
  go('start', 'habits')
  expect(isHeld()).toBe(true)
  go('habits', 'players')
  expect(isHeld()).toBe(false)
})

it('keeps the row an address points to in view, also when it is drawn later', () => {
  const show = vi.fn()
  const go = open()
  go('one', 'two#row')
  expect(isHeld()).toBe(true)
  const row = Object.assign(document.createElement('p'), { id: 'row', scrollIntoView: show })
  document.body.append(row)
  grow()
  expect(show).toHaveBeenCalledTimes(1)
  row.remove()
})

it('leaves the reader where they are when an address is new', () => {
  const go = open()
  go('one', 'two')
  go('two', 'three')
  expect(isHeld()).toBe(false)
})
