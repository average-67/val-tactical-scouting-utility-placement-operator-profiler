import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import { missOf } from '@/lib/forecast/miss'

const series = (key: string, map: string) =>
  ({ key, veto: [{ step: 1, who: 'team', kind: 'ban', map }] }) as unknown as HistorySeries
const matches = [series('now', 'bind'), series('old', 'haven')]
const step = (hit: boolean, took: string) =>
  ({ hit, kind: 'ban', played: [took], shown: ['lotus', 'split'] }) as const

it('says why our first name was not taken', () => {
  const of = (hit: boolean, took: string) =>
    missOf({ ...step(hit, took), played: [took], shown: ['lotus', 'split'] }, matches, 'now')
  expect(of(true, 'lotus')).toBeUndefined()
  expect(of(false, 'split')).toBe('named')
  expect(of(false, 'bind')).toBe('new')
  expect(of(false, 'haven')).toBe('other')
})
