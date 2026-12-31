import { expect, it } from 'vitest'
import {
  ChartKind,
  footOf,
  isLabel,
  rowsOf,
  type TipCard,
  tipText,
  tipWords,
} from '@/lib/stats/tip'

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
    'Ascent\nMap, 31 vetoes\n32%, 10/31 vetoes\nBanned: 45%, 14/31\nPicked: 6%, 2/31, fewer than 8\nLeague: 27%\nOpen: Jett, Omen\nBoth teams counted',
  )
  expect(footOf(CARD)).toEqual(['Faded: fewer than 8 vetoes', 'Both teams counted'])
  expect(tipText({ ...CARD, few: true })).toContain('Fewer than 8 vetoes')
})

it('says the league of a row after the own sample, and the sample of a league alone after it', () => {
  const rows = [
    { name: 'Won', value: '80%', league: { value: '70%' }, note: '4/5 rounds', few: true },
    { name: 'Banned', league: { who: 'Role', value: '57%', count: '34/60 games' } },
  ]
  expect(tipText({ title: 'Vi', rows })).toBe(
    'Vi\nWon: 80%, 4/5 rounds, fewer than 8, league 70%\nBanned: Role 57%, 34/60 games',
  )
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
  expect(isLabel({ title: 'Jett', sub: 'Duelist' })).toBe(true)
  expect(isLabel({ title: 'Jett', count: '30/40 rounds' })).toBe(false)
})
