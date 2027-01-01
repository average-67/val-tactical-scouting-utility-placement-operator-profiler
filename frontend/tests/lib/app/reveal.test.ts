import { afterEach, expect, it, vi } from 'vitest'
import { startReveal } from '@/lib/app/motion/reveal'

const CARD = '<section class="bg-card rounded-lg"></section>'
const SNOW = '<i data-snow></i>'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  document.documentElement.className = ''
  document.body.innerHTML = ''
})

it('brings the snow in with the first card of its tile', () => {
  vi.useFakeTimers()
  let show: IntersectionObserverCallback = () => {}
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(run: IntersectionObserverCallback) {
        show = run
      }
      observe() {}
      unobserve() {}
    },
  )
  document.body.innerHTML = `
    <div data-page-head>${CARD}${SNOW}</div>
    <div data-tile="wrapped"><div><h2>Title</h2>${CARD}${CARD}</div>${SNOW}</div>
    <div data-tile="waiting">${CARD}${SNOW}</div>`
  const io = startReveal({ isFetching: () => 0, subscribe: () => {} })
  const cards = [...document.querySelectorAll('h2, .bg-card')]
  const entries = cards.slice(0, -1).map((target) => ({ target, isIntersecting: true }))
  show(entries as unknown as IntersectionObserverEntry[], io!)
  const turns = (what: string) =>
    [...document.querySelectorAll<HTMLElement>(what)].map((el) => el.style.getPropertyValue('--i'))
  expect(turns('.bg-card')).toEqual(['0', '2', '3', ''])
  expect(turns('[data-snow]')).toEqual(['0', '2', ''])
})
