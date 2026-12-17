import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import { makeRate } from '@/lib/stats/rate'
import { bandLabel, chancePercent, historyOptions, pickedWord, vetoSentence } from '@/lib/text/history-text'

const series = (opponent: string, map: string, agents: string[]): HistorySeries => ({
  key: opponent,
  date: '2025-01-01',
  event: 'e',
  opponent,
  score: makeRate(1, 1, 'maps'),
  won: true,
  replay: false,
  veto: [],
  maps: [
    {
      number: 1,
      date: '',
      map,
      won: true,
      score: makeRate(13, 20, 'rounds'),
      picked_by: null,
      agents,
      their_agents: ['sova'],
    },
  ],
})

it('words a band and a chance', () => {
  expect(bandLabel('40_50')).toBe('40% to 50%')
  expect(chancePercent(0.466)).toBe('47%')
})

it('words who picked and each veto step', () => {
  expect(pickedWord('opponent', 'C9', 'NRG')).toBe('picked by NRG')
  expect(pickedWord('both', 'C9', 'NRG')).toBe('decider')
  expect(pickedWord(null, 'C9', 'NRG')).toBe('')
  expect(vetoSentence({ step: 1, who: 'team', action: 'ban', map: 'bind' }, 'C9', 'NRG')).toBe(
    'C9 banned Bind',
  )
  expect(vetoSentence({ step: 7, who: 'both', action: 'decider', map: 'lotus' }, 'C9', 'NRG')).toBe(
    'Lotus left over',
  )
})

it('lists each opponent, map and agent once', () => {
  const o = historyOptions([series('nrg', 'haven', ['omen']), series('nrg', 'bind', ['omen'])])
  expect(o).toEqual({ opponents: ['nrg'], maps: ['bind', 'haven'], agents: ['omen', 'sova'] })
})
