import { expect, it } from 'vitest'
import { countText } from '@/lib/stats/shapes'
import {
  againstLine,
  gamesLine,
  gapLine,
  pointsLine,
  shareTip,
  tip,
  ChartKind,
  gapWords,
  isLabel,
  pointsGap,
  rowsOf,
  type TipCard,
  tipText,
  tipWords,
} from '@/lib/stats/tip'

const s = (count: number, total: number) => ({ count, total })

it('puts the title first and leaves empty lines out', () => {
  expect(tip('A', undefined, false, 'B')).toBe('A\nB')
})

it('gives a share its games, and a percent only from 8 games', () => {
  expect(gamesLine(s(12, 20), 'games')).toBe('60% (12/20 games)')
  expect(gamesLine(s(3, 5), 'games')).toBe('60% (3/5 games), fewer than 8')
  expect(gamesLine(s(0, 0), 'games')).toBe('None in this window')
})

it('gives the gap to the league only when both sides have enough games', () => {
  expect(againstLine(s(12, 20), s(50, 100), undefined, 'games')).toBe(
    '10 points more than the league (50%, 100 games)',
  )
  expect(againstLine(s(12, 20), 61)).toBe('1 point less than the league (61%)')
  expect(againstLine(s(12, 20), 60)).toBe('Same as the league (60%)')
  expect(againstLine(s(0, 2000), s(9, 3110), undefined, 'games')).toBe(
    'Same as the league (<1%, 3,110 games)',
  )
  expect(againstLine(s(12, 20), s(1, 5))).toBeUndefined()
  expect(againstLine(s(3, 5), s(1, 5))).toBeUndefined()
})

it('gives the number of the league without a gap when their own games are few', () => {
  expect(againstLine(s(3, 5), 50)).toBe('The league: 50%')
  expect(againstLine(s(0, 0), 50, 'the league on blue side')).toBe('The league on blue side: 50%')
  expect(shareTip('Baron', s(3, 5), s(100, 200), 'games')).toBe(
    'Baron\n60% (3/5 games), fewer than 8\nThe league: 50% (200 games)',
  )
})

it('says the gap of a measure in its own unit', () => {
  const one = (v: number) => v.toFixed(1)
  expect(gapLine(9.1, 8.8, one)).toBe('0.3 more than the league (8.8)')
  expect(gapLine(8.81, 8.8, one)).toBe('Same as the league (8.8)')
  expect(gapLine(9.23, 8.58, one)).toBe('0.6 more than the league (8.6)')
  expect(gapLine(1100, 2900, countText)).toBe('1,800 less than the league (2,900)')
  expect(pointsLine(27.4, 20.5, 'the role')).toBe('6 points more than the role (21%)')
  expect(gapLine(8, null, one)).toBeUndefined()
})

const CARD: TipCard = {
  title: 'Ascent',
  sub: 'Map, 31 vetoes',
  value: '32%',
  count: '10/31 vetoes',
  chart: {
    kind: ChartKind.donut,
    parts: [
      { name: 'Banned', value: '45%', note: '14/31', size: 14 },
      { name: 'Picked', value: '6%', note: '2/31', size: 2, few: true },
    ],
  },
  rows: [{ name: 'League', value: '27%' }],
  strips: [{ name: 'Open', icons: ['Jett', 'Omen'].map((name) => ({ name, icon: null })) }],
  gap: '5 points more than the league',
  foot: ['Both teams counted'],
  unit: 'vetoes',
}

it('lists a card as plain lines, its title first', () => {
  expect(tipText(CARD)).toBe(
    'Ascent\nMap, 31 vetoes\n32% (10/31 vetoes)\nBanned: 45% (14/31)\nPicked: 6% (2/31), fewer than 8\nLeague: 27%\nOpen: Jett, Omen\n5 points more than the league\nFaded: fewer than 8 vetoes\nBoth teams counted',
  )
  expect(tipText({ ...CARD, few: true })).toContain('Fewer than 8 vetoes')
  expect(tipText({ ...CARD, few: true })).not.toContain('more than')
})

it('takes the rows from the parts and the named bars, then its own', () => {
  expect(rowsOf(CARD).map((r) => r.name)).toEqual(['Banned', 'Picked', 'League'])
  const bars = [{ part: 62 }, { part: 48, name: 'Defence' }]
  const card = { title: 'x', chart: { kind: ChartKind.bars, bars }, rows: [{ name: 'League' }] }
  expect(rowsOf(card).map((r) => r.name)).toEqual(['Defence', 'League'])
})

it('says the ends of a line to a screen reader, not every point', () => {
  const points = [800, 4400, null, 4300].map((value, i) => ({
    name: `Round ${i + 1}`,
    value,
    text: `${value}`,
  }))
  const tip = { title: 'Money', chart: { kind: ChartKind.line, points, at: 1 } }
  expect(tipText(tip)).toBe('Money')
  expect(tipWords(tip)).toBe(
    'Money\nFirst Round 1: 800, last Round 4: 4300, highest Round 2: 4400, lowest Round 1: 800',
  )
})

it('knows a label from a card, and words a gap', () => {
  expect(isLabel('Smaller')).toBe(true)
  expect(isLabel('a\nb')).toBe(false)
  expect(isLabel({ title: 'Jett', sub: 'Duelist', quiet: true })).toBe(true)
  expect(isLabel({ title: 'Jett', sub: 'Duelist' })).toBe(false)
  expect(gapWords(-300, '300 credits')).toBe('300 credits less than the league')
  expect(pointsGap(51, 50, 'the role')).toBe('1 point more than the role')
})
