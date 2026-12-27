import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { viewChanger } from '@/lib/app/view-change'

let steps: string[]
let still = false
const start = vi.fn((update: () => Promise<void>) => {
  steps.push(document.documentElement.dataset.change ?? '')
  const finished = update().then(() => void steps.push('slide'))
  return { ready: Promise.resolve(), finished }
})
const commit = async () => void steps.push('commit')

beforeEach(() => {
  steps = []
  still = false
  start.mockClear()
  vi.stubGlobal('matchMedia', () => ({ matches: still }))
  Object.assign(document, { startViewTransition: start })
  history.replaceState(null, '', '/a')
})
afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, 'startViewTransition')
})

it('keeps the old page until the answers of the new one are in', async () => {
  let busy = true
  const change = viewChanger(() => busy)
  await change(commit)
  expect(start).not.toHaveBeenCalled() // the first page has nothing to come from
  history.replaceState(null, '', '/b')
  const done = change(commit)
  await new Promise((r) => setTimeout(r, 120))
  expect(steps).toEqual(['commit', 'page', 'commit'])
  busy = false
  await done
  expect(steps.at(-1)).toBe('slide')
  expect(document.documentElement.dataset.change).toBeUndefined()
})

it('tells a choice on the page from another page, and does not wait for ever', async () => {
  const change = viewChanger(() => true)
  await change(commit)
  await change(commit)
  expect(steps).toEqual(['commit', 'pick', 'commit', 'slide'])
})

it('changes at once under reduced motion', async () => {
  still = true
  const change = viewChanger(() => false)
  await change(commit)
  await change(commit)
  expect(start).not.toHaveBeenCalled()
})
