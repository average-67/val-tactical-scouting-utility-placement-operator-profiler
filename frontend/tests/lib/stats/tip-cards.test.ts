import { expect, it } from 'vitest'
import {
  countTip,
  pairCard,
  partsCard,
  seriesCard,
  shareCard,
  shareRow,
  sumCard,
  valueCard,
} from '@/lib/stats/tip-cards'
import { ChartKind, footOf, tipText } from '@/lib/stats/tip'

const share = (count: number, total: number) => ({ count, total })
const league = share(580, 2000)

it('builds a share with the league on its bar and beside it', () => {
  const card = shareCard('Full buy', share(120, 350), {
    unit: 'rounds',
    league,
  })
  expect(tipText(card)).toBe('Full buy\n34%, 120/350 rounds\nLeague: 29%, 2,000 rounds')
  expect(card.chart).toMatchObject({ bars: [{ line: 29 }] })
})

it('says when the cases are few', () => {
  const text = tipText(shareCard('A', share(2, 5), { unit: 'rounds', league }))
  expect(text).toContain('Fewer than 8 rounds')
})

it('draws nothing when nothing was counted, and keeps the league', () => {
  const card = shareCard('A', share(0, 0), { league: 50, hint: 'What counts' })
  expect(card.chart).toBeUndefined()
  expect(card.value).toBeUndefined()
  expect(tipText(card)).toBe('A\nLeague: 50%\nNone in this window\nWhat counts')
})

it('leaves out a league too small to name, and takes a bare number or another side', () => {
  expect(shareCard('A', share(5, 10), { league: share(1, 2) }).league).toBeUndefined()
  expect(tipText(shareCard('A', share(5, 10), { league: 40 }))).toContain('League: 40%')
  const role = tipText(shareCard('A', share(1, 1200), { league: 2, against: 'the role' }))
  expect(role).toContain('<1%, 1/1,200')
  expect(role).toContain('Role: 2%')
  expect(role).not.toContain('League')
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

it('writes a row with the league right after the percent', () => {
  const won = shareRow('Won', share(76, 120), { unit: 'rounds', league: 70 })
  expect(won).toMatchObject({ value: '63%', league: { value: '70%' }, few: false })
  expect(tipText({ title: 'Lotus', rows: [won] })).toBe(
    'Lotus\nWon: 63%, 76/120 rounds, league 70%',
  )
  const none = shareRow('Won', share(0, 0), { unit: 'rounds', look: 'bg-chart-1' })
  expect(none).toEqual({ name: 'Won', look: 'bg-chart-1', note: 'no rounds' })
})

it('names the units of the rows with few cases', () => {
  const rows = [
    shareRow('Won', share(20, 30), { unit: 'rounds' }),
    shareRow('First duels', share(2, 2), { unit: 'duels' }),
    shareRow('Maps', share(1, 3), { unit: 'maps' }),
  ]
  expect(footOf(shareCard('OXY', share(30, 40), { unit: 'rounds', rows }))).toEqual([
    'Faded: fewer than 8 duels or maps',
  ])
})

it('gives amounts a bar, and leads and clock times rows only', () => {
  const credits = valueCard('Spent', 1500, {
    league: 1200,
    text: (v) => `${v} credits`,
  })
  expect(credits.chart?.kind).toBe(ChartKind.bars)
  expect(credits.league?.value).toBe('1200 credits')
  const signed = (v: number) => (v > 0 ? `+${v}` : String(v))
  const lead = valueCard('Gold lead', 320, {
    league: 200,
    text: signed,
    against: 'the role',
  })
  expect(lead.chart).toBeUndefined()
  expect(tipText(lead)).toBe('Gold lead\n+320\nRole: +200')
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const time = valueCard('First', 340, { league: 372, text: clock })
  expect(time.chart).toBeUndefined()
  expect(tipText(time)).toBe('First\n5:40\nLeague: 6:12')
  expect(valueCard('Kills', 1234).value).toBe('1,234')
})

it('cuts a donut up to four parts and a bar beyond, and says nothing on none', () => {
  const part = (size: number) => ({ name: String(size), size })
  expect(partsCard('A', [1, 2, 3, 4].map(part)).chart?.kind).toBe(ChartKind.donut)
  expect(partsCard('A', [1, 2, 3, 4, 5].map(part)).chart?.kind).toBe(ChartKind.stack)
  expect(tipText(partsCard('A', [part(0)]))).toBe('A\nNone in this window')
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
  expect(tipText(card)).toBe('Won\nRound 2\n55%\nLeague: 50%')
})

it('makes a counted number a share card only with the league in reach', () => {
  const said = { value: '62%', count: '31/50 rounds' }
  expect(countTip('A', said)).toBe('31/50 rounds')
  expect(tipText(countTip('A', { ...said, league: 'league 50%' }))).toBe(
    'A\n62%, 31/50 rounds\nLeague: 50%',
  )
  expect(tipText(countTip('A', { ...said, league: 'league 50%', leagueCount: '900 rounds' }))).toBe(
    'A\n62%, 31/50 rounds\nLeague: 50%, 900 rounds',
  )
})

it('names the counted thing in the plural and keeps the sample as the page wrote it', () => {
  const text = tipText(
    countTip('A', { value: '100%', count: '1/1 round, full buy', league: 'league 50%' }),
  )
  expect(text).toContain('100%, 1/1 round, full buy')
  expect(text).toContain('Fewer than 8 rounds')
  expect(text).not.toContain('rounds, full buy')
  const few = { value: '20%', count: '1/5 rounds with Vyse', league: 'league 50%' }
  expect(tipText(countTip('A', few))).toContain('Fewer than 8 rounds with Vyse')
  expect(tipText(countTip('A', few))).not.toContain('Vyses')
})

it('keeps a league under 1% as printed', () => {
  expect(
    tipText(countTip('A', { value: '5%', count: '1/20 rounds', league: 'league <1%' })),
  ).toContain('League: <1%')
})
