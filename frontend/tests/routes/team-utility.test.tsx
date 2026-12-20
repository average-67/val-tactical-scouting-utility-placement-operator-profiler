import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('shows ability round samples in the filter choices', () => {
  const route = readFileSync('src/routes/teams.$team.utility.tsx', 'utf8')
  expect(route).toContain('note: `${r.rounds.count}/${r.rounds.total} rounds`')
})
