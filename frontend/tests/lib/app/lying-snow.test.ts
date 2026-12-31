import { expect, it } from 'vitest'
import { driftOf } from '@/lib/app/winter/lying-snow'

it('puts snow on some tiles, always the same ones', () => {
  const ids = ['a', 'b', 'c', 'd', 'e']
  expect(ids.map(driftOf).filter(Boolean)).toHaveLength(3)
  expect(driftOf('start')).toBe(driftOf('start'))
})
