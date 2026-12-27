import { expect, it } from 'vitest'
import type { Picture } from '@/lib/app/things'
import { forPage, forPick } from '@/lib/game/outfit'
import { ABILITIES, AGENTS, hasWeaponImage, MAPS, WEAPON_H } from '@/lib/game/val-assets'

it('every agent, map, gun and ability dresses him', () => {
  expect([...AGENTS].filter((agent) => !forPick({ agent }))).toEqual([])
  expect([...MAPS].filter((map) => !forPick({ map }))).toEqual([])
  expect([...ABILITIES].filter((ability) => !forPick({ ability }))).toEqual([])
  expect(Object.keys(WEAPON_H).filter((weapon) => !forPick({ weapon }))).toEqual([])
  expect(hasWeaponImage('vandal')).toBe(true)
})

it('holds the real gun or ability, as long as it is against the others', () => {
  const held = (weapon: string) => forPick({ weapon })?.thing[0] as Picture
  for (const weapon of Object.keys(WEAPON_H)) {
    expect(held(weapon).src, weapon).toBe(`/val/weapon/${weapon}.webp`)
    expect(
      held(weapon).at.every((share) => share > 0 && share < 1),
      weapon,
    ).toBe(true)
  }
  expect(held('operator').cells).toBeGreaterThan(held('vandal').cells)
  expect(held('vandal').cells).toBeGreaterThan(held('classic').cells)
  expect(forPage('operator')?.thing[0]).toEqual(held('operator'))
})

it('comes as the agent, else as the one whose ability it is', () => {
  const jett = forPick({ map: 'icebox', agent: 'jett', weapon: 'operator' })!
  expect(jett.hat[0]).toBe('tuft')
  expect(jett.tip).toBe('Dressed as Jett, with the Operator')
  const viper = forPick({ map: 'icebox', ability: 'snake-bite' })!
  expect(viper.tip).toBe('Dressed as Viper, with snake bite')
  expect(viper.on).toContain('filters')
  expect((viper.thing[0] as Picture).src).toBe('/val/ability/snake-bite.webp')
  expect(
    [...ABILITIES].filter((ability) => !forPick({ ability })?.tip?.startsWith('Dressed')),
  ).toEqual([])
  expect(forPick({ map: 'icebox' })?.hat[0]).toBe('fur')
})

it('a new agent wears what its role wears, and no pick leaves him to the page', () => {
  expect(forPick({ agent: 'veto' })?.hat[0]).toBe('helmet')
  expect(forPick({})).toBeUndefined()
  expect(forPage('economy')?.thing[0]).toBe('coin')
})
