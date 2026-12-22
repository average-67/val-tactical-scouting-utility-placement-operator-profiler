import { expect, it } from 'vitest'
import { HIDDEN_COUNTRIES } from '@/lib/game/flags'

const data = import.meta.glob('../../../../backend/src/*/data/{players,teams}.json', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>
const flags = new Set(
  Object.keys(import.meta.glob('/public/flags/*.svg')).map((f) => f.match(/(\w+)\.svg$/)![1]),
)

it('has a flag for every country of the players and teams', () => {
  expect(Object.keys(data)).toHaveLength(2)
  const used = Object.values(data).flatMap((text) =>
    [...text.matchAll(/"country": ?"(\w{2})"/g)].map((m) => m[1].toLowerCase()),
  )
  expect(used.length).toBeGreaterThan(0)
  expect([...new Set(used)].filter((c) => !flags.has(c) && !HIDDEN_COUNTRIES.includes(c))).toEqual(
    [],
  )
})
