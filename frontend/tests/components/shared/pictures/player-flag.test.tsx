import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Flagged, PlayerLabel } from '@/components/shared/pictures/player-flag'

vi.mock('@/hooks/address/use-place', () => ({
  useCountry: (handle?: string) => (handle === 'Faker' ? 'kr' : undefined),
}))

afterEach(cleanup)

it('puts the flag of a player on the corner of their picture', () => {
  const { container } = render(
    <Flagged player="Faker" size={40}>
      <i />
    </Flagged>,
  )
  expect(screen.getByAltText('South Korea').className).toContain('absolute')
  expect(container.firstElementChild?.children).toHaveLength(2)
})

it('leaves a picture that is no player, and a player with no known country, without a flag', () => {
  render(
    <>
      <Flagged size={40}>
        <i />
      </Flagged>
      <PlayerLabel name="Nobody" />
    </>,
  )
  expect(screen.queryByRole('img')).toBeNull()
  expect(screen.getByText('Nobody')).toBeDefined()
})
