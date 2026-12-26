import { expect, it } from 'vitest'
import { CODES, REASONS } from '@/components/errors/error-copy'

it('words the same_team code', () => {
  expect(CODES.same_team.text).toBe('Choose two different teams.')
  expect(REASONS.same_team).toBeTruthy()
})
