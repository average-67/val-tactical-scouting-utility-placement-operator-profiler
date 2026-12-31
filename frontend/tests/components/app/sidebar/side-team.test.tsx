import { cleanup, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { SideTeam } from '@/components/app/sidebar/side-team'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}))

afterEach(cleanup)

it.each([
  [false, 1],
  [true, 0],
])('no team yet %s: %i mark that says a click changes the team', (empty, marks) => {
  const { container } = render(
    <SideTeam go={{ to: '/teams' }} label="Change team" art={null} name="C9" empty={empty} rail>
      45 maps
    </SideTeam>,
  )
  expect(container.querySelectorAll('.lucide-chevrons-up-down')).toHaveLength(marks)
})
