import { expect, it } from 'vitest'
import {
  countTip,
  pairCard,
  partsCard,
  seriesCard,
  shareCard,
  sumCard,
  valueCard,
} from '@/lib/stats/tip-cards'
import { ChartKind, tipText } from '@/lib/stats/tip'

const share = (count: number, total: number) => ({ count, total })
const league = share(580, 2000)

it('builds a share with its league bar, league beside it and gap', () => {
  const card = shareCard('Full buy', share(120, 350), {
    unit: 'rounds',
    league,
  })
  expect(tipText(card)).toBe(
    'Full buy\n34%, 120/350 rounds\nLeague: 29%, 2,000 rounds\n5 points more than the league',
  )
  expect(card.chart).toMatchObject({ bars: [{ line: 29 }] })
})

it('claims no gap on few cases and says so', () => {
  const text = tipText(shareCard('A', share(2, 5), { unit: 'rounds', league }))
  expect(text).toContain('Fewer than 8 rounds')
  expect(text).not.toContain('than the league')
})

it('draws nothing when nothing was counted, and keeps the league', () => {
  const card = shareCard('A', share(0, 0), { league: 50, hint: 'What counts' })
  expect(card.chart).toBeUndefined()
  expect(card.value).toBeUndefined()
  expect(tipText(card)).toBe('A\nLeague: 50%\nNone in this window\nWhat counts')
})

it('leaves out a league too small to name, and takes a bare number or another side', () => {
  expect(shareCard('A', share(5, 10), { league: share(1, 2) }).rows).toEqual([])
  expect(tipText(shareCard('A', share(5, 10), { league: 40 }))).toContain('10 points more')
  const role = tipText(shareCard('A', share(1, 1200), { league: 2, against: 'the role' }))
  expect(role).toContain('<1%, 1/1,200')
  expect(role).toContain('Role: 2%')
  expect(role).toContain('2 points less than the role')
})

it('puts two sides on two bars', () => {
  const sides = [
    { name: 'Attack', share: share(27, 50) },
    { name: 'Defence', share: share(0, 0) },
  ]
  expect(tipText(pairCard('Won', sides, { unit: 'rounds' }))).toBe(
    'Won\nAttack: 54%, 27/50 rounds\nDefence: no rounds',
  )
  const none = pairCard('Won', [sides[1]!, sides[1]!])
  expect(none.chart).toBeUndefined()
})

it('gives amounts a bar, and leads and clock times rows only', () => {
  const credits = valueCard('Spent', 1500, {
    league: 1200,
    text: (v) => `${v} credits`,
  })
  expect(credits.chart?.kind).toBe(ChartKind.bars)
  expect(credits.gap).toBe('300 credits more than the league')
  const signed = (v: number) => (v > 0 ? `+${v}` : String(v))
  const lead = valueCard('Gold lead', 320, {
    league: 200,
    text: signed,
    against: 'the role',
  })
  expect(lead.chart).toBeUndefined()
  expect(lead.gap).toBe('120 more than the role')
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const time = valueCard('First', 340, { league: 372, text: clock })
  expect(time.chart).toBeUndefined()
  expect(time.gap).toBe('0:32 less than the league')
  expect(valueCard('Kills', 1234).value).toBe('1,234')
})

it('cuts a donut up to four parts and a bar beyond, and says nothing on none', () => {
  const part = (size: number) => ({ name: String(size), size })
  expect(partsCard('A', [1, 2, 3, 4].map(part)).chart?.kind).toBe(ChartKind.donut)
  expect(partsCard('A', [1, 2, 3, 4, 5].map(part)).chart?.kind).toBe(ChartKind.stack)
  expect(tipText(partsCard('A', [part(0)]))).toBe('A\nNone in this window')
})

it('reads a share under 1% as nothing in a gap', () => {
  const text = (v: number) => (v > 0 && v < 1 ? '<1%' : `${v}%`)
  expect(valueCard('A', 0.4, { league: 6, text }).gap).toBe('6 points less than the league')
})

it('adds amounts up in a last row, and has no headline number', () => {
  const rows = [
    { name: 'Smoke', value: '5.2', look: 'bg-chart-1' },
    { name: 'Flash', value: '3.1', look: 'bg-chart-2' },
  ]
  const card = sumCard('Jett', rows, { value: '8.3', note: 'a map' }, { count: '12 maps' })
  expect(card.chart).toBeUndefined()
  expect(tipText(card)).toBe('Jett\n12 maps\nSmoke: 5.2\nFlash: 3.1\nTotal: 8.3, a map')
  expect(tipText(sumCard('Jett', [], { value: '0' }))).toBe('Jett\nNone in this window')
})

it('shares one list of points between the cards of a line', () => {
  const points = [
    { name: 'Round 1', value: 40, text: '40%' },
    { name: 'Round 2', value: 55, text: '55%' },
  ]
  const card = seriesCard('Won', points, 1, {
    league: [45, 50],
    text: (v) => `${v}%`,
  })
  expect(card.chart?.kind === ChartKind.line && card.chart.points).toBe(points)
  expect(tipText(card)).toBe('Won\nRound 2\n55%\nLeague: 50%\n5 points more than the league')
})

it('makes a counted number a share card only with the league in reach', () => {
  expect(countTip('A', '45%', '31/50 rounds')).toBe('31/50 rounds')
  expect(tipText(countTip('A', '62%', '31/50 rounds', 'league 50%'))).toContain(
    '12 points more than the league',
  )
})

it('names the counted thing in the plural and keeps the sample as the page wrote it', () => {
  const text = tipText(countTip('A', '100%', '1/1 round, else full buy', 'league 50%'))
  expect(text).toContain('100%, 1/1 round, else full buy')
  expect(text).toContain('Fewer than 8 rounds')
  expect(text).not.toContain('rounds, else')
})

it('keeps a league under 1% as printed', () => {
  expect(tipText(countTip('A', '5%', '1/20 rounds', 'league <1%'))).toContain('League: <1%')
})
