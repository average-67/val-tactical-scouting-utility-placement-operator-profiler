import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { BarList, PairBars } from '@/components/shared/bars'
import { TipLayer } from '@/components/shared/tip-layer'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}))

afterEach(cleanup)

it('accepts rate as an alias of share', () => {
  const { container } = render(
    <BarList items={[{ key: 'a', label: 'A', rate: { count: 3, total: 10 } }]} />,
  )
  expect(container.textContent).toContain('3/10')
})

it('gives the test icon a tooltip of its own, beside the one of its row', () => {
  const test = { row: { kind: 'habit.pace', result: 'record_only' } } as const
  render(
    <>
      <TipLayer />
      <BarList items={[{ key: 'a', label: 'A', rate: { count: 3, total: 10 }, test }]} />
    </>,
  )
  expect(screen.getByRole('listitem').dataset.tip).toContain('3/10 rounds')
  const link = screen.getByRole('link', { name: 'History only' })
  vi.spyOn(link, 'matches').mockImplementation((asked) => asked === ':focus-visible')
  fireEvent.focusIn(link)
  const tip = screen.getByRole('tooltip')
  expect(tip.textContent).toContain('History only')
})

it('a row opens a page only when it has a link', () => {
  const items = [
    { key: 'a', label: 'Lotus', share: { count: 3, total: 10 }, link: { to: '/teams' as const } },
    { key: 'b', label: 'B', share: { count: 3, total: 10 } },
  ]
  render(<BarList items={items} />)
  expect(screen.getAllByRole('link')).toHaveLength(1)
  expect(screen.getByRole('link', { name: 'Lotus' }).getAttribute('href')).toBe('/teams')
  const [linked, plain] = screen.getAllByRole('listitem')
  expect(linked.className).toContain('row-live')
  expect(plain.className).not.toContain('row-live')
})

it('picks with the whole row and leaves a link in it on its own', () => {
  const onPick = vi.fn()
  const row = { key: 'a', label: 'A Main', share: { count: 3, total: 10 } }
  const note = <a href="/players">neT</a>
  render(<BarList stacked items={[{ ...row, icon: 'x', note }]} onPick={onPick} />)
  const button = screen.getByRole('button', { name: /A Main/ })
  button.click()
  expect(onPick).toHaveBeenCalledWith('a')
  expect(button.contains(screen.getByRole('link', { name: 'neT' }))).toBe(false)
})

it('marks the one row the address chose', () => {
  const items = ['a', 'b'].map((key) => ({ key, label: key, share: { count: 3, total: 10 } }))
  render(<BarList items={items} chosen="b" />)
  expect(screen.getAllByRole('listitem').map((row) => row.getAttribute('aria-current'))).toEqual([
    null,
    'true',
  ])
})

it('draws a pair in the colour of its row, the other side in grey, and says so in the legend', () => {
  const share = { count: 20, total: 40 }
  const row = (key: string, fill: string) => ({ key, label: key, a: share, b: share, fill })
  const items = [row('a', 'bg-one'), row('b', 'bg-two'), row('c', 'bg-one')]
  const { container } = render(<PairBars names={['Us', 'Them']} items={items} />)
  const looks = (at: string) =>
    [...container.querySelectorAll(at)].map((e) => /\bbg-\S+/.exec(e.className)?.[0])
  const [own, other] = ['bg-one', 'bg-chart-5']
  expect(looks('.bar-fill')).toEqual([own, other, 'bg-two', other, own, other])
  expect(looks('.size-mark > *')).toEqual([own, 'bg-two'])
  expect(looks('.size-mark')).toEqual([undefined, other])
})

it('puts the tip on the button, so the keyboard reaches it', () => {
  const items = [{ key: 'a', label: 'A', share: { count: 3, total: 10 }, tip: 'more' }]
  const { container } = render(<BarList items={items} onPick={() => {}} />)
  expect(container.querySelector('button')?.dataset.tip).toBeTruthy()
  expect(container.querySelector('li')?.dataset.tip).toBeUndefined()
})
