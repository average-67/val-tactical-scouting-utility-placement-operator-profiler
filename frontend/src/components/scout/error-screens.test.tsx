import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

const navigate = vi.fn()
let search: Record<string, unknown> = {}

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: unknown }) => <a>{children as never}</a>,
  useLocation: () => undefined,
  useMatch: () => undefined,
  useNavigate: () => navigate,
  useParams: () => ({}),
  useRouter: () => ({}),
  useSearch: () => search,
}))
vi.mock('./team-picker', () => ({ useTeamDialog: () => ({ teams: [{ slug: 'a', name: 'Alpha' }, { slug: 'b', name: 'Beta' }] }) }))

const { ErrorNotice } = await import('./error-screens')

const show = (code: string, params: Record<string, string>) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ErrorNotice code={code} params={params} />
    </QueryClientProvider>,
  )

it('removes the against team when the error names it and opponent is also set', () => {
  search = { opponent: 'a', against: 'b' }
  show('invalid_opponent', { team: 'b' })
  fireEvent.click(screen.getByRole('button', { name: /Remove/ }))
  expect(navigate.mock.calls[0][0].search).toEqual({ opponent: 'a', against: undefined })
})

it('removes the opponent when the error names it and against is also set', () => {
  navigate.mockClear()
  search = { opponent: 'a', against: 'b' }
  show('invalid_opponent', { team: 'a' })
  fireEvent.click(screen.getAllByRole('button', { name: /Remove/ })[0])
  expect(navigate.mock.calls[0][0].search).toEqual({ opponent: undefined, against: 'b' })
})

it('says the vetoes were not recorded and offers every game', () => {
  navigate.mockClear()
  search = { window: 'patch-12.09' }
  show('not_recorded', { team: 'a', window: 'patch-12.09', feature: 'veto' })
  expect(screen.getByText(/didn't record this team's map vetoes/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Show all games' }))
  expect(navigate.mock.calls[0][0].search).toEqual({ window: 'all' })
})
