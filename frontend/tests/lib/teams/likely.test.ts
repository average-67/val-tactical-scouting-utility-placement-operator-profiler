import { expect, it } from 'vitest'
import { likelyOpponents } from '@/lib/teams/likely'

const team = (slug: string, group: string) => ({
  slug,
  name: slug,
  tag: slug,
  sub: '',
  group,
  games: 1,
  series: 1,
})
const TEAMS = [team('us', 'A'), team('far', 'B'), team('rare', 'A'), team('often', 'A')]
const MET = new Map([
  ['far', 90],
  ['rare', 1],
  ['often', 12],
])
const slugs = (found: { slug: string }[]) => found.map((t) => t.slug)

it('proposes the own league first, the most met on top, never the team itself', () => {
  const found = likelyOpponents('us', TEAMS, MET)
  expect(slugs(found)).toEqual(['often', 'rare', 'far'])
  expect(found[0]!.why).toMatch(/^Met in 12 /)
})

it('puts a planned match first, once, with its soonest day', () => {
  const booked = [
    { slug: 'far', why: '15 Jan' },
    { slug: 'rare', why: '16 Jan' },
    { slug: 'far', why: '20 Jan' },
    { slug: 'unknown', why: '21 Jan' },
  ]
  const found = likelyOpponents('us', TEAMS, MET, booked)
  expect(slugs(found)).toEqual(['far', 'rare', 'often'])
  expect(found[0]!.why).toBe('15 Jan')
})
