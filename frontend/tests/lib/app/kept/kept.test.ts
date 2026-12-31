import type { AnyRouter } from '@tanstack/react-router'
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useKept } from '@/hooks/screen/use-kept'
import { keepChoices } from '@/lib/app/kept/kept'

const at = (key: string) => ({ state: { __TSR_key: key } })
const open = (key: string) => window.history.replaceState({ __TSR_key: key }, '')

function start() {
  const on: Record<string, (event: object) => void> = {}
  keepChoices({
    subscribe: (type: string, run: (event: object) => void) => {
      on[type] = run
      return () => {}
    },
  } as unknown as Pick<AnyRouter, 'subscribe'>)
  return (from: string, to: string) => {
    on.onBeforeLoad({ fromLocation: at(from) })
    cleanup()
    open(to)
  }
}

const choice = () => renderHook(() => useKept('list', 'short')).result

beforeEach(() => sessionStorage.clear())
afterEach(cleanup)

it('gives a page the reader comes back to its choice, and a new page the usual one', () => {
  open('one')
  const go = start()
  const first = choice()
  act(() => first.current[1]('long'))
  go('one', 'two')
  expect(choice().current[0]).toBe('short')
  go('two', 'one')
  expect(choice().current[0]).toBe('long')
})

it('gives them back after a reload, with the scroll place', async () => {
  open('three')
  start()
  const list = choice()
  act(() => list.current[1]('long'))
  vi.stubGlobal('scrollY', 900)
  window.dispatchEvent(new Event('pagehide'))
  vi.unstubAllGlobals()
  vi.resetModules()
  const { keptHere, keptScroll } = await import('@/lib/app/kept/kept')
  expect(keptHere('list')).toBe('long')
  expect(keptScroll()).toBe(900)
  open('four')
  expect(keptScroll()).toBeUndefined()
})
