import { expect, it } from 'vitest'
import { Route } from '@/routes/teams.$team.operator'

const [fresh] = Route.options.search!.middlewares!
const after = (now: object, then: object) => fresh({ search: now, next: () => then } as never)

it('keeps the gun board as it is while the page filters stay', () => {
  const now = { window: 'all', player: 'neT', who: 'OXY', buy: 'pistol' }
  expect(after(now, { ...now, window: '2025' })).toMatchObject({ who: 'OXY', buy: 'pistol' })
})

it('starts the gun board again for another player or gun', () => {
  const now = { player: 'neT', weapon: 'vandal', who: 'OXY', buy: 'pistol' }
  const gone = { who: undefined, buy: undefined }
  expect(after(now, { ...now, player: 'mitch' })).toMatchObject(gone)
  expect(after(now, { ...now, weapon: 'odin' })).toMatchObject(gone)
})
