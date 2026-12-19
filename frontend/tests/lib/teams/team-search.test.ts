import { describe, expect, it } from 'vitest'
import { searchTeams } from '@/lib/teams/team-search'

const teams = [
  { name: 'Sentinels', tag: 'SEN', place: 'United States' },
  { name: 'Made In Brazil', tag: 'MIB', place: 'Brazil' },
  { name: 'FURIA', tag: 'FUR', place: 'Brazil' },
  { name: 'VISA KRÜ Blaze', tag: 'VKB', place: 'Latin America' },
  { name: 'Fnatic', tag: 'FNC', place: '' },
]
const find = (query: string) =>
  searchTeams(teams, query, (t) => [t.name, t.tag, t.place]).map((t) => t.name)

describe('searchTeams', () => {
  it('keeps every team for an empty query', () => {
    expect(find('  ')).toHaveLength(teams.length)
  })
  it('finds the name, the tag and the place', () => {
    expect(find('senti')).toEqual(['Sentinels'])
    expect(find('fnc')).toEqual(['Fnatic'])
    expect(find('brazil')).toEqual(['Made In Brazil', 'FURIA'])
  })
  it('finds a word with letters left out', () => {
    expect(find('brzl')).toEqual(['Made In Brazil', 'FURIA'])
    expect(find('sntnls')).toEqual(['Sentinels'])
  })
  it('finds a word with one letter wrong, extra or missing', () => {
    expect(find('brasil')).toEqual(['Made In Brazil', 'FURIA'])
    expect(find('fnaatic')).toEqual(['Fnatic'])
    expect(find('sentinals')).toEqual(['Sentinels'])
  })
  it('ignores accents and case', () => {
    expect(find('kru')).toEqual(['VISA KRÜ Blaze'])
    expect(find('LATIN')).toEqual(['VISA KRÜ Blaze'])
  })
  it('puts exact matches before close ones', () => {
    expect(find('fur')).toEqual(['FURIA'])
    expect(find('furi')[0]).toBe('FURIA')
  })
  it('needs every word to match', () => {
    expect(find('brazil furia')).toEqual(['FURIA'])
    expect(find('brazil xyzq')).toEqual([])
  })
  it('does not stretch short words', () => {
    expect(find('zz')).toEqual([])
    expect(find('sen')).toEqual(['Sentinels'])
  })
})
