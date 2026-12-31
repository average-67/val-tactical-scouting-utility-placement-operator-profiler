import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BarList, PairBars } from '@/components/shared/charts/bars'
import { GapChart, widestGap } from '@/components/shared/charts/gap-chart'
import { GapList } from '@/components/shared/charts/gap-list'
import { HeatCell } from '@/components/shared/charts/heat-cell'
import { IconShares } from '@/components/shared/charts/icon-shares'
import { Stack } from '@/components/shared/charts/stack'
import { Stat } from '@/components/shared/cards/stat'
import { TimeDots } from '@/components/shared/charts/time-dots'

afterEach(cleanup)

const many = { count: 30, total: 50 }
const few = { count: 1, total: 2 }
const league = { count: 100, total: 200 }

it('writes a percentage for fewer than 8 cases, and keeps the count', () => {
  const { container } = render(
    <>
      <BarList items={[{ key: 'a', label: 'A', share: few, ref: few }]} unit="games" />
      <PairBars names={['With', 'Without']} items={[{ key: 'a', label: 'A', a: few, b: few }]} />
      <Stat label="A" share={few} league={few} />
      <HeatCell share={few} depth={1} />
      <IconShares label="A" items={[{ key: 'a', icon: null, share: few, tip: 'A' }]} />
    </>,
  )
  const tips = [...container.querySelectorAll<HTMLElement>('[data-tip]')].map((e) => e.dataset.tip)
  expect(container.textContent).toContain('50%')
  expect(container.textContent).toContain('1/2')
  expect(tips.join()).toContain('50%, 1/2 games')
  expect(tips.join()).toContain('Fewer than 8 games')
})

it('names the league on every row', () => {
  render(
    <BarList items={['a', 'b'].map((key) => ({ key, label: key, share: many, ref: league }))} />,
  )
  expect(screen.getAllByText('league')).toHaveLength(2)
})

it('explains faded bars only when there are some', () => {
  const names: [string, string] = ['With', 'Without']
  render(<PairBars names={names} items={[{ key: 'a', label: 'A', a: many, b: league }]} />)
  expect(screen.queryByText(/Faded/)).toBeNull()
  cleanup()
  render(<PairBars names={names} items={[{ key: 'a', label: 'A', a: many, b: few }]} />)
  expect(screen.getByText('Faded: fewer than 8 rounds')).toBeTruthy()
})

describe('Stat', () => {
  it('puts the league beside the share', () => {
    const { container } = render(<Stat label="First dragon" share={many} league={league} />)
    expect(container.textContent).toContain('60%')
    expect(container.textContent).toContain('30/50')
    expect(container.textContent).toContain('league 50%')
  })

  it('keeps the percent, the count and the league when there are few cases', () => {
    const { container } = render(<Stat label="First dragon" share={few} league={league} />)
    expect(container.textContent).toBe('First dragon50%1/2league 50%')
  })
})

describe('HeatCell', () => {
  it('tints by depth and leaves few cases and zeros plain', () => {
    const { container } = render(
      <>
        <HeatCell share={many} depth={0.5} />
        <HeatCell share={few} depth={1} />
        <HeatCell share={{ count: 0, total: 50 }} />
      </>,
    )
    const [tinted, plain, zero] = container.children
    expect((tinted as HTMLElement).getAttribute('style')).toContain('20%')
    expect(plain.getAttribute('style')).toBeNull()
    expect(zero.textContent).toBe('0')
  })
})

describe('GapChart', () => {
  const step = (key: string, gap: number | null, isFew = false) => ({
    key,
    label: key,
    gap,
    text: String(gap),
    tip: { title: `Step ${key}`, value: String(gap) },
    few: isFew,
  })

  it('names the widest gap of the steps with enough games', () => {
    expect(widestGap([step('1', 100), step('2', -300), step('3', 900, true)])).toBe(1)
    expect(widestGap([step('1', null), step('2', 0)])).toBe(-1)
  })

  it('reads every step to a screen reader', () => {
    render(<GapChart least={10} axis="Step" steps={[step('1', 100)]} />)
    expect(screen.getByLabelText('Step 1. 100')).toBeTruthy()
  })
})

it('draws no track for a measure without a league to compare with', () => {
  const row = { value: 1.5, text: '1.5', games: '142 games', tip: 'Wards' }
  render(
    <GapList
      items={[
        { ...row, key: 'a', label: 'With', league: 1 },
        { ...row, key: 'b', label: 'Without', league: null },
      ]}
    />,
  )
  const tracks = screen.getAllByRole('listitem').map((li) => li.querySelector('.bg-track'))
  expect(tracks.map(Boolean)).toEqual([true, false])
})

it('draws no part for a count of zero', () => {
  const { container } = render(
    <Stack
      total={4}
      parts={[
        { key: 'a', count: 4, fill: 'bg-chart-1', tip: 'All' },
        { key: 'b', count: 0, fill: 'bg-chart-2', tip: 'None' },
      ]}
    />,
  )
  expect(container.querySelectorAll('[data-tip]')).toHaveLength(1)
})

it('keeps the rows of a clock without a single moment, and names only faded dots', () => {
  const firsts = (seconds: number | null) => (
    <TimeDots
      label="Firsts"
      few="games"
      format={String}
      marks={[{ key: 'team', name: 'Team', look: 'bg-bar' }]}
      rows={[
        {
          key: 'dragon',
          label: 'Dragon',
          value: '2 games',
          tip: 'Dragon',
          few: true,
          dots: [{ key: 'team', seconds }],
        },
      ]}
    />
  )
  const { rerender } = render(firsts(null))
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
  expect(screen.queryByText(/^Faded/)).toBeNull()
  rerender(firsts(300))
  expect(screen.getByText('Faded: fewer than 8 games')).toBeTruthy()
})

it('marks moments on a shared clock and skips unknown ones', () => {
  const { container } = render(
    <TimeDots
      label="Firsts"
      format={(s) => `${s / 60} min`}
      marks={[
        { key: 'team', name: 'Team', look: 'bg-bar' },
        { key: 'league', name: 'League', look: 'bg-card' },
      ]}
      rows={[
        {
          key: 'dragon',
          label: 'Dragon',
          value: '5:00',
          tip: 'Dragon',
          dots: [
            { key: 'team', seconds: 300 },
            { key: 'league', seconds: null },
          ],
        },
      ]}
    />,
  )
  expect(container.querySelectorAll('.size-3.absolute')).toHaveLength(1)
  expect(screen.getByText('5 min')).toBeTruthy()
})
