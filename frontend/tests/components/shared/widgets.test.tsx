import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BarList, PairBars } from '@/components/shared/bars'
import { Columns } from '@/components/shared/columns'
import { GapChart, widestGap } from '@/components/shared/gap-chart'
import { GapList } from '@/components/shared/gap-list'
import { HeatCell } from '@/components/shared/heat-cell'
import { IconShares } from '@/components/shared/icon-shares'
import { Block } from '@/components/shared/layout'
import { SplitRing } from '@/components/shared/plots'
import { Stack } from '@/components/shared/stack'
import { Stat } from '@/components/shared/stat'
import { TimeDots } from '@/components/shared/time-dots'
import { scaleTo } from '@/lib/stats/scale'

afterEach(cleanup)

const many = { count: 30, total: 50 }
const few = { count: 1, total: 2 }
const league = { count: 100, total: 200 }

it('writes no percentage for fewer than 8 cases', () => {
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
  expect(container.textContent + tips.join()).not.toContain('%')
  expect(container.textContent).toContain('1/2')
})

it('names the league line once', () => {
  render(
    <BarList items={['a', 'b'].map((key) => ({ key, label: key, share: many, ref: league }))} />,
  )
  expect(screen.getAllByText('league')).toHaveLength(1)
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
  it('compares with the league in points', () => {
    const { container } = render(<Stat label="First dragon" share={many} league={league} />)
    expect(container.textContent).toContain('60%')
    expect(container.textContent).toContain('30/50')
    expect(container.textContent).toContain('▲ 10 pts vs league 50%')
  })

  it('says why there is no gap when there are few cases', () => {
    render(<Stat label="First dragon" share={few} league={league} unit="games" />)
    expect(screen.getByText('Fewer than 8 games')).toBeTruthy()
  })
})

describe('HeatCell', () => {
  it('tints by depth and leaves few cases and zeros plain', () => {
    const { container } = render(
      <>
        <HeatCell share={many} depth={0.5} />
        <HeatCell share={few} depth={1} />
        <HeatCell share={{ count: 0, total: 50 }} sm />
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
    tip: `Step ${key}\n${gap}`,
    few: isFew,
  })

  it('names the widest gap of the steps with enough games', () => {
    expect(widestGap([step('1', 100), step('2', -300), step('3', 900, true)])).toBe(1)
    expect(widestGap([step('1', null), step('2', 0)])).toBe(-1)
  })

  it('reads every step to a screen reader', () => {
    render(<GapChart names={['Team', 'League']} least={10} axis="Step" steps={[step('1', 100)]} />)
    expect(screen.getByLabelText('Step 1. 100')).toBeTruthy()
  })

  it('leaves the same room above and below when the gaps are small', () => {
    const steps = [step('1', 0), step('2', 2)]
    const { container } = render(
      <GapChart names={['Team', 'League']} least={10} axis="Step" steps={steps} />,
    )
    expect(container.querySelector<HTMLElement>('.h-px')?.style.top).toBe('60%')
  })

  it('writes every number while they fit on a phone, and only clear ones when they do not', () => {
    const draw = (n: number) => {
      cleanup()
      const steps = Array.from({ length: n }, (_, i) => step(String(i), 100 + i, i === 0))
      render(<GapChart names={['Team', 'League']} least={10} axis="Step" steps={steps} />)
      return steps.map(({ text }) => screen.queryByText(text)?.className)
    }
    const roomy = draw(12)
    expect(roomy[0]).toContain('text-muted-foreground')
    expect(roomy.join(' ')).not.toContain('max-sm:hidden')
    const [thin, plain, widest] = [0, 1, 12].map((i) => draw(13)[i])
    expect(thin).toBeUndefined()
    expect(plain).toContain('max-sm:hidden')
    expect(widest).not.toContain('max-sm:hidden')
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

it('gives every part of a ring its share of the ticks, and marks where the parts of the league end', () => {
  const part = (key: string, count: number, league: number) => ({
    key,
    name: key,
    share: { count, total: 40 },
    league: { count: league, total: 100 },
    look: `look-${key}`,
  })
  const { container } = render(
    <SplitRing
      label="Attack"
      unit="rounds"
      parts={[part('save', 10, 50), part('force', 10, 25), part('full', 20, 25)]}
    />,
  )
  const ticks = [...container.querySelectorAll('rect')]
  const drawn = (look: string) => ticks.filter((t) => t.classList.contains(look)).length
  expect(['look-save', 'look-force', 'look-full'].map(drawn)).toEqual([11, 11, 20])
  const long = ticks.flatMap((t, i) => (t.classList.contains('fill-foreground') ? [i] : []))
  expect(long).toEqual([22, 33])
  expect(screen.getAllByRole('listitem')[1].textContent).toBe('force25%10/40league 25%')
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

it('puts the end ticks and every column on one scale', () => {
  const { container } = render(
    <Columns
      label="Wards"
      scale={scaleTo(4)}
      steps={[2, 4].map((value) => ({
        key: String(value),
        parts: [{ key: 'one', value, fill: 'bg-bar' }],
        tip: `${value} wards`,
      }))}
    />,
  )
  const heights = [...container.querySelectorAll<HTMLElement>('li [style*="height"]')].map(
    (e) => e.style.height,
  )
  expect(heights).toEqual(['50%', '100%'])
  expect(screen.getAllByRole('listitem')[0].dataset.tip).toBe('2 wards')
})

it('fills a column whose value is under one', () => {
  const { container } = render(
    <Columns
      label="Wards"
      scale={scaleTo(0.4)}
      steps={[
        {
          key: 'one',
          tip: '0.4 wards',
          parts: [
            { key: 'a', value: 0.1, fill: 'bg-bar' },
            { key: 'b', value: 0.3, fill: 'bg-track' },
          ],
        },
      ]}
    />,
  )
  const grows = [...container.querySelectorAll<HTMLElement>('[style*="flex-grow"]')].map((e) =>
    Number(e.style.flexGrow),
  )
  expect(grows.reduce((sum, g) => sum + g, 0)).toBeCloseTo(1)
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
  expect(container.querySelectorAll('.size-mark.absolute')).toHaveLength(1)
  expect(screen.getByText('5 min')).toBeTruthy()
})

it('puts controls between the title and the graph', () => {
  const { container } = render(
    <Block mark="ban" title="Title" lead="" sub="" controls={<button type="button">Side</button>}>
      <p>Graph</p>
    </Block>,
  )
  expect(container.textContent).toBe('TitleSideGraph')
})
