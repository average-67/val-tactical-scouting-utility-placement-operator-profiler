import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PairTable } from '@/components/shared/charts/pair-table'
import { pickTip } from '@/lib/app/tips/tip-target'
import type { HalfTips } from '@/lib/stats/tip-cards'

vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const pair = (left: number, right: number) => ({
  left: { count: left, total: left + right },
  right: { count: right, total: left + right },
  tips: [{ title: `${left} to ${right}` }, { title: `${right} to ${left}` }] as HalfTips,
})
const PAIRS: Record<string, ReturnType<typeof pair>> = {
  'Ace Xan': pair(20, 13),
  'Ace Yul': pair(1, 2),
  'Bee Xan': pair(9, 9),
}

const show = (roomBeside: boolean, cols = ['Xan', 'Yul']) => {
  vi.stubGlobal('matchMedia', () => ({
    matches: roomBeside,
    addEventListener() {},
    removeEventListener() {},
  }))
  render(
    <PairTable
      caption="Kills"
      corner={['Left', 'Top']}
      rows={[{ name: 'Ace' }, { name: 'Bee' }]}
      cols={cols.map((name) => ({ name }))}
      pairOf={(row, col) => PAIRS[`${row} ${col}`]}
    />,
  )
  return screen.getAllByRole('cell').slice(1)
}

it('shows both counts, and the rest in the tooltip where there is no room beside them', () => {
  const cells = show(false)
  expect(cells.map((c) => c.textContent)).toEqual(['20×13', '1×2', '9×9', '×No data yet'])
  expect(cells.map((c) => c.dataset.tip)).toEqual(['20 to 13', '1 to 2', '9 to 9', 'No data yet'])
})

it('lets the keyboard reach an empty place too, and leaves out a player against themselves', () => {
  const cells = show(false, ['Xan', 'Yul', 'Ace'])
  expect(cells.map((c) => c.tabIndex)).toEqual([0, 0, -1, 0, 0, 0])
  expect(cells[2]!.textContent).toBe('')
})

it('says at each count what this count is', () => {
  show(false)
  const [left, right] = ['20', '13'].map((count) => pickTip(screen.getByText(count))?.dataset.tip)
  expect([left, right]).toEqual(['20 to 13', '13 to 20'])
})

it('fills the bigger count, lighter for a few cases, and neither in a tie', () => {
  show(false)
  const fill = (count: string) =>
    screen.getAllByText(count).map((c) => /--chart-\d\)_\d+%/.exec(c.className)?.[0])
  expect(fill('20')).toEqual(['--chart-1)_40%'])
  expect(fill('13')).toEqual([undefined])
  expect(fill('2')).toEqual(['--chart-2)_20%'])
  expect(fill('9')).toEqual([undefined, undefined])
})

it('shows the gap and the percent beside the counts of the row or column under the pointer', () => {
  const cells = show(true)
  expect(cells.map((c) => c.textContent)).toEqual([
    '20+761%×13-739%',
    '1-1×2+1',
    '9050%×9050%',
    '×No data yet',
  ])
  expect(cells.map((c) => c.dataset.tip)).toEqual([undefined, undefined, undefined, 'No data yet'])
  const lit = () => cells.map((c) => c.dataset.lit === 'true')
  fireEvent.pointerEnter(screen.getByRole('rowheader', { name: /Ace/ }))
  expect(lit()).toEqual([true, true, false, false])
  fireEvent.pointerLeave(screen.getByRole('rowheader', { name: /Ace/ }))
  expect(lit()).toEqual(Array(4).fill(false))
  fireEvent.pointerEnter(screen.getByRole('columnheader', { name: /Yul/ }))
  expect(lit()).toEqual([false, true, false, true])
})

it('keeps to the tooltip with more than five players on top', () => {
  const [first] = show(true, ['Xan', 'Yul', 'Zed', 'Uma', 'Vic', 'Wyn'])
  expect([first.textContent, first.dataset.tip]).toEqual(['20×13', '20 to 13'])
})
