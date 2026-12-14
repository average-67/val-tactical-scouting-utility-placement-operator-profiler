import { expect, it } from 'vitest'
import { useTeamDialog } from '@/components/scout/team-picker'
import { useTeamAsker } from '@/components/scout/use-teams'

it('keeps useTeamDialog as the same hook', () => {
  expect(useTeamDialog).toBe(useTeamAsker)
})
