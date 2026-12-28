import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import {
  dateTip,
  historyOptions,
  pickedWord,
  shortDate,
  vetoSentence,
} from '@/lib/text/history-text'

const series = (opponent: string, map: string, agents: string[]): HistorySeries => ({
  key: opponent,
  date: '2025-01-01',
  event: 'e',
  opponent,
  score: { count: 1, total: 1 },
  won: true,
  replay: false,
  review: false,
  veto: [],
  games: [
    {
      game_number: 1,
      date: '',
      map,
      won: true,
      score: { count: 13, total: 20 },
      picked_by: null,
      players: [],
      duels: [],
      rounds: [],
      agents,
      their_agents: ['sova'],
    },
  ],
})

it('words who picked and each veto step', () => {
  expect(pickedWord('opponent', 'C9', 'NRG')).toBe('picked by NRG')
  expect(pickedWord('both', 'C9', 'NRG')).toBe('decider')
  expect(pickedWord(null, 'C9', 'NRG')).toBe('')
  expect(vetoSentence({ step: 1, who: 'team', kind: 'ban', map: 'bind' }, 'C9', 'NRG')).toBe(
    'C9 banned Bind',
  )
  expect(vetoSentence({ step: 7, who: 'both', kind: 'decider', map: 'lotus' }, 'C9', 'NRG')).toBe(
    'Lotus left over',
  )
})

it('lists each opponent, map and agent once', () => {
  const o = historyOptions([series('nrg', 'haven', ['omen']), series('nrg', 'bind', ['omen'])])
  expect(o).toEqual({ opponents: ['nrg'], maps: ['bind', 'haven'], agents: ['omen', 'sova'] })
})

it('writes the day first and names the month in the tooltip', () => {
  expect(shortDate('2026-10-03')).toBe('3/10/2026')
  expect(dateTip('2026-10-03')).toBe('3 Oct 2026')
})
