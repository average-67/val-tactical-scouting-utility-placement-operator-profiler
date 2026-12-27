import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startReveal } from '@/lib/app/reveal'

const watched = new Set<Element>()
let fire: (e: Partial<IntersectionObserverEntry>[]) => void

class FakeIO {
  constructor(cb: (e: IntersectionObserverEntry[]) => void) {
    fire = (e) => cb(e as IntersectionObserverEntry[])
  }
  observe = (e: Element) => watched.add(e)
  unobserve = (e: Element) => watched.delete(e)
}

const tick = () => new Promise((r) => setTimeout(r))
const card = () => Object.assign(document.createElement('div'), { className: 'bg-card rounded-lg' })

beforeEach(() => {
  watched.clear()
  document.body.innerHTML = ''
  vi.stubGlobal('IntersectionObserver', FakeIO)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})
afterEach(() => vi.unstubAllGlobals())

describe('startReveal', () => {
  it('watches section headings outside cards, not headings inside them', async () => {
    startReveal({ isFetching: () => 0, subscribe: () => {} })
    const wrap = document.createElement('section')
    const loose = document.createElement('h2')
    const boxed = card()
    const inner = document.createElement('h2')
    boxed.append(inner)
    wrap.append(loose, boxed)
    document.body.append(wrap)
    await tick()
    expect([...watched]).toEqual([loose, boxed])
  })

  it('watches added cards only, not the rest of the page', async () => {
    startReveal({ isFetching: () => 0, subscribe: () => {} })
    const old = card()
    document.body.append(old)
    await tick()
    watched.clear()
    const wrap = document.createElement('section')
    const inner = card()
    wrap.append(inner, document.createElement('span'))
    document.body.append(wrap)
    await tick()
    expect([...watched]).toEqual([inner])
  })

  it('does not scan the document again for a tooltip', async () => {
    startReveal({ isFetching: () => 0, subscribe: () => {} })
    const a = card()
    document.body.append(a)
    await tick()
    watched.clear()
    document.body.append(document.createElement('p'))
    await tick()
    expect(watched.size).toBe(0)
  })

  it('stops watching a card that is removed', async () => {
    startReveal({ isFetching: () => 0, subscribe: () => {} })
    const a = card()
    document.body.append(a)
    await tick()
    expect(watched.has(a)).toBe(true)
    a.remove()
    await tick()
    expect(watched.has(a)).toBe(false)
  })

  it('unobserves cards inside a removed subtree without walking every node', async () => {
    startReveal({ isFetching: () => 0, subscribe: () => {} })
    const wrap = document.createElement('section')
    const inner = card()
    wrap.append(inner)
    document.body.append(wrap)
    await tick()
    expect(watched.has(inner)).toBe(true)
    const spy = vi.spyOn(wrap, 'querySelectorAll')
    wrap.remove()
    await tick()
    expect(watched.has(inner)).toBe(false)
    expect(spy.mock.calls.every(([q]) => q !== '*')).toBe(true)
  })

  it('picks up a node that becomes a card by a class change', async () => {
    startReveal({ isFetching: () => 0, subscribe: () => {} })
    const el = document.createElement('div')
    document.body.append(el)
    await tick()
    expect(watched.has(el)).toBe(false)
    el.className = 'reveal'
    await tick()
    expect(watched.has(el)).toBe(true)
  })

  it('watches cards already on the page when it starts', () => {
    const a = card()
    document.body.append(a)
    startReveal({ isFetching: () => 0, subscribe: () => {} })
    expect(watched.has(a)).toBe(true)
  })

  it('marks a card in view as shown', async () => {
    startReveal({ isFetching: () => 0, subscribe: () => {} })
    const a = card()
    document.body.append(a)
    await tick()
    fire([{ target: a, isIntersecting: true }])
    expect(a.classList.contains('in')).toBe(true)
    expect(watched.has(a)).toBe(false)
  })

  it('lets the text of a card rise once, then drops the mark', async () => {
    startReveal({ isFetching: () => 0, subscribe: () => {} })
    const a = card()
    document.body.append(a)
    await tick()
    vi.useFakeTimers()
    fire([{ target: a, isIntersecting: true }])
    expect(a.classList.contains('rise')).toBe(true)
    vi.advanceTimersByTime(2000)
    expect(a.className).toBe('bg-card rounded-lg in')
    vi.useRealTimers()
  })

  it.each(['pointerup', 'click', 'keydown'])('ends the rise on %s', async (type) => {
    startReveal({ isFetching: () => 0, subscribe: () => {} })
    const a = card()
    document.body.append(a)
    await tick()
    fire([{ target: a, isIntersecting: true }])
    document.body.dispatchEvent(new Event(type, { bubbles: true }))
    expect(a.className).toBe('bg-card rounded-lg in')
  })

  it('holds a card back while its data loads, for at most 1.5 s', async () => {
    startReveal({ isFetching: () => 1, subscribe: () => {} })
    const a = card()
    document.body.append(a)
    await tick()
    vi.useFakeTimers()
    fire([{ target: a, isIntersecting: true }])
    vi.advanceTimersByTime(1499)
    expect(watched.has(a)).toBe(false)
    vi.advanceTimersByTime(1)
    expect(watched.has(a)).toBe(true)
    fire([{ target: a, isIntersecting: true }])
    expect(a.classList.contains('in')).toBe(true)
    vi.useRealTimers()
  })

  it('keeps a shown card in place when its classes are written again', async () => {
    startReveal({ isFetching: () => 0, subscribe: () => {} })
    const a = card()
    document.body.append(a)
    await tick()
    fire([{ target: a, isIntersecting: true }])
    a.className = 'bg-card rounded-lg picked'
    await tick()
    expect(a.className).toBe('bg-card rounded-lg picked in')
  })

  it('lets the cards of the first page rise, and shows those of any other page at once', async () => {
    startReveal({ isFetching: () => 0, subscribe: () => {} })
    const show = async (path: string) => {
      history.replaceState(null, '', path)
      const a = card()
      document.body.replaceChildren(a)
      await tick()
      return a
    }
    const first = await show(location.pathname)
    expect(first.classList.contains('in')).toBe(false)
    const other = await show('/two')
    expect(other.className).toBe('bg-card rounded-lg in')
    expect(watched.has(other)).toBe(false)
    expect(document.documentElement.classList.contains('rv')).toBe(false)
    history.replaceState(null, '', '/')
  })

  it('does nothing when the user asks for reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(startReveal({ isFetching: () => 0, subscribe: () => {} })).toBeUndefined()
  })
})
