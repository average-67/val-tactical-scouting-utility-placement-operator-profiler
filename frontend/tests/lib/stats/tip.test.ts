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
  isLabel,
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
  expect(gamesLine(s(12, 20), 'games')).toBe('60%, 12/20 games')
  expect(gamesLine(s(3, 5), 'games')).toBe('60%, 3/5 games, fewer than 8')
  expect(gamesLine(s(0, 0), 'games')).toBe('None in this window')
})

it('gives the number of the other side, never the gap in words', () => {
  expect(againstLine(s(12, 20), s(50, 100), undefined, 'games')).toBe('The league: 50%, 100 games')
  expect(againstLine(s(0, 2000), s(9, 3110), undefined, 'games')).toBe(
    'The league: <1%, 3,110 games',
  )
  expect(againstLine(s(12, 20), 61)).toBe('The league: 61%')
  expect(againstLine(s(12, 20), s(1, 5))).toBeUndefined()
  expect(againstLine(s(0, 0), 50, 'the league on blue side')).toBe('The league on blue side: 50%')
  expect(shareTip('Baron', s(3, 5), s(100, 200), 'games')).toBe(
    'Baron\n60%, 3/5 games, fewer than 8\nThe league: 50%, 200 games',
  )
  expect(gapLine(1100, 2900, countText)).toBe('The league: 2,900')
  expect(gapLine(8, null, countText)).toBeUndefined()
  expect(pointsLine(27.4, 20.5, 'the role')).toBe('The role: 21%')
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
  foot: ['Both teams counted'],
  unit: 'vetoes',
}

it('lists a card as plain lines, its title first', () => {
  expect(tipText(CARD)).toBe(
    'Ascent\nMap, 31 vetoes\n32%, 10/31 vetoes\nBanned: 45%, 14/31\nPicked: 6%, 2/31, fewer than 8\nLeague: 27%\nOpen: Jett, Omen\nFaded: fewer than 8 vetoes\nBoth teams counted',
  )
  expect(tipText({ ...CARD, few: true })).toContain('Fewer than 8 vetoes')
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

it('knows a label from a card', () => {
  expect(isLabel('Smaller')).toBe(true)
  expect(isLabel('a\nb')).toBe(false)
  expect(isLabel({ title: 'Jett', sub: 'Duelist', quiet: true })).toBe(true)
  expect(isLabel({ title: 'Jett', sub: 'Duelist' })).toBe(false)
})
