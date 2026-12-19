import { expect, it } from 'vitest'
import type { Filters, WindowEntry } from '@/api/generated'
import {
  hiddenWindows,
  lastOffReason,
  patchChoices,
  resolveWindow,
  windowAnswer,
  windowChoices,
} from '@/components/filters/filter-derive'

const win = (value: string, played: number, more: Partial<WindowEntry> = {}) =>
  ({ value, played, kind: 'last', first: null, last: null, thin: false, ...more }) as WindowEntry

const filters = (more: Partial<Filters>) =>
  ({ windows: [], patches: [], events: [], seasons: [], ...more }) as unknown as Filters

it('resolveWindow falls back from page default to meta to scope', () => {
  const f = filters({ meta: win('last-10', 10) })
  expect(resolveWindow(f, undefined, undefined, 'all')).toEqual({
    defaultWindow: 'all',
    current: 'all',
    used: 'all',
  })
  expect(resolveWindow(f, undefined, undefined, undefined).current).toBe('last-10')
  expect(resolveWindow(undefined, undefined, undefined, undefined).current).toBe('')
})

it('windowChoices counts on the chosen map and gives the reason when none', () => {
  const f = filters({ windows: [win('last-5', 5, { also: ['x', 'last-10'] }), win('last-10', 10)] })
  const g = filters({ windows: [win('last-5', 0), win('last-10', 3)] })
  const plain = windowChoices(f, f, undefined)
  expect(plain.map((w) => w.count)).toEqual([5, 10])
  expect(plain[0].also).toEqual(['x'])
  const onMap = windowChoices(f, g, 'bind')
  expect(onMap.map((w) => w.count)).toEqual([0, 3])
  expect(onMap[0].off).toContain('Bind')
  expect(onMap[1].off).toBeUndefined()
})

it('patchChoices, hiddenWindows and windowAnswer read the answer', () => {
  const f = filters({
    patches: [{ patch: '9.1', played: 4, seasons: ['s1'], events: ['e1'] }],
    unavailable: [win('last-20', 2)],
    windows: [win('all', 40, { also: ['2026'] })],
  })
  expect(patchChoices(f)).toEqual([{ value: '9.1', label: '9.1', count: 4, scopes: ['s1', 'e1'] }])
  expect(hiddenWindows(f)).toEqual({ 'last-20': 2 })
  expect(windowAnswer(f, '2026')).toEqual({ value: '2026', games: 40 })
  expect(windowAnswer(f, 'nope')).toBeUndefined()
})

it('lastOffReason only applies with an opponent filter on the page', () => {
  expect(lastOffReason({ vs: 'a' }, ['vs'])).toContain('clear the opponent')
  expect(lastOffReason({ vs: 'a' }, ['map'])).toBeUndefined()
  expect(lastOffReason({ against: 'a' }, ['against'])).toContain('clear the opponent')
})
