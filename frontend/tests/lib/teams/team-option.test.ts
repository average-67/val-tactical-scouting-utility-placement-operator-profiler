import { describe, expect, it } from 'vitest'
import { cloud9First, topFirst } from '@/lib/teams/team-option'
import { searchTeams } from '@/lib/teams/team-search'

const team = (slug: string) => ({ slug, name: slug })
const slugs = (teams: { slug: string }[]) => teams.map((t) => t.slug)

describe('cloud9First', () => {
  it('puts Cloud9 first and keeps the order of the rest', () => {
    expect(slugs(cloud9First(['g2', 'fnc', 'cloud9', 'sen'].map(team)))).toEqual([
      'cloud9',
      'g2',
      'fnc',
      'sen',
    ])
  })

  it('leaves a list without Cloud9 as it is', () => {
    expect(slugs(cloud9First(['g2', 'fnc'].map(team)))).toEqual(['g2', 'fnc'])
  })

  it('keeps Cloud9 only when the query matches it', () => {
    const all = ['g2', 'cloud9', 'fnc'].map(team)
    const find = (q: string) => slugs(cloud9First(searchTeams(all, q, (t) => [t.name])))
    expect(find('')).toEqual(['cloud9', 'g2', 'fnc'])
    expect(find('cloud')).toEqual(['cloud9'])
    expect(find('fnc')).toEqual(['fnc'])
  })

  it('has no Cloud9 once it is excluded as the opponent', () => {
    const scouted = 'cloud9'
    expect(
      slugs(cloud9First(['cloud9', 'g2'].map(team).filter((t) => t.slug !== scouted))),
    ).toEqual(['g2'])
  })
})

describe('topFirst', () => {
  it('lists the top leagues first, then the teams with most games', () => {
    const entry = (name: string, group: string, games: number) => ({ name, group, games })
    const teams = [
      entry('Small', 'Some League', 12),
      entry('Busy', 'Some League', 300),
      entry('Top', 'VCT EMEA', 40),
      entry('Alike', 'Some League', 12),
    ]
    expect(topFirst(teams).map((t) => t.name)).toEqual(['Top', 'Busy', 'Alike', 'Small'])
  })
})
