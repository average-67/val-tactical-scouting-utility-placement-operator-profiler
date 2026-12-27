import { expect, it } from 'vitest'
import { thing } from '@/lib/app/things'
import { GUN_ART } from '@/lib/game/gun-art'
import { forPage, forPick } from '@/lib/game/outfit'
import { ABILITIES, AGENTS, hasWeaponImage, MAPS, WEAPON_H } from '@/lib/game/val-assets'

it('every agent, map, gun and ability dresses him', () => {
  expect([...AGENTS].filter((agent) => !forPick({ agent }))).toEqual([])
  expect([...MAPS].filter((map) => !forPick({ map }))).toEqual([])
  expect([...ABILITIES].filter((ability) => !forPick({ ability }))).toEqual([])
  expect(Object.keys(WEAPON_H).filter((weapon) => !forPick({ weapon }))).toEqual([])
  expect(hasWeaponImage('vandal')).toBe(true)
})

it('every gun has a drawing of its own, and his hand is on it', () => {
  const guns = Object.keys(WEAPON_H).filter((weapon) => weapon !== 'melee')
  expect(guns.filter((gun) => !GUN_ART[gun])).toEqual([])
  expect(new Set(guns.map((gun) => GUN_ART[gun].rows.join())).size).toBe(guns.length)
  for (const gun of guns) {
    const { rows, at } = thing([GUN_ART[gun], '#000000', '#ffffff'])
    expect(
      rows.every((r) => r.length === rows[0].length),
      gun,
    ).toBe(true)
    expect(rows[at[1]][at[0]], gun).not.toBe('.')
  }
})

it('comes as the agent, with the picked gun or ability in his hand', () => {
  const jett = forPick({ map: 'icebox', agent: 'jett', weapon: 'operator' })!
  expect([jett.hat[0], jett.thing[0]]).toEqual(['tuft', GUN_ART.operator])
  expect(jett.tip).toBe('Dressed as Jett, with the Operator')
  expect(forPick({ agent: 'viper', ability: 'snake-bite' })?.thing[0]).toBe('potion')
  expect(forPick({ map: 'icebox' })?.hat[0]).toBe('fur')
})

it('a new agent wears what its role wears, and no pick leaves him to the page', () => {
  expect(forPick({ agent: 'veto' })?.hat[0]).toBe('helmet')
  expect(forPick({})).toBeUndefined()
  expect(forPage('economy')?.thing[0]).toBe('coin')
})
