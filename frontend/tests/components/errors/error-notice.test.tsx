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
vi.mock('@/hooks/use-teams', async (orig) => ({
  ...(await orig<typeof import('@/hooks/use-teams')>()),
  useTeamList: () => ({ name: (slug: string) => ({ a: 'Alpha', b: 'Beta' })[slug] ?? slug }),
}))

const { ErrorNotice } = await import('@/components/errors/error-notice')

const show = (code: string, params: Record<string, string>) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ErrorNotice code={code} params={params} />
    </QueryClientProvider>,
  )

it('removes the against team when the error names it and vs is also set', () => {
  search = { vs: 'a', against: 'b' }
  show('invalid_opponent', { team: 'b' })
  fireEvent.click(screen.getByRole('button', { name: /Remove/ }))
  expect(navigate.mock.calls[0][0].search).toEqual({ vs: 'a', against: undefined })
})

it('removes vs when the error names it and against is also set', () => {
  navigate.mockClear()
  search = { vs: 'a', against: 'b' }
  show('invalid_opponent', { team: 'a' })
  fireEvent.click(screen.getAllByRole('button', { name: /Remove/ })[0])
  expect(navigate.mock.calls[0][0].search).toEqual({ vs: undefined, against: 'b' })
})

it('names the player nobody has rounds of, and takes only that player off', () => {
  navigate.mockClear()
  search = { map: 'haven', player: 'Nobody' }
  show('no_games_in_window', { player: 'Nobody' })
  expect(screen.getByText('No games for Player: Nobody.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Remove Player: Nobody' }))
  expect(navigate.mock.calls[0][0].search).toEqual({ map: 'haven', player: undefined })
})

it('says the vetoes were not recorded and offers every game', () => {
  navigate.mockClear()
  search = { window: 'patch-12.09' }
  show('not_recorded', { team: 'a', window: 'patch-12.09', feature: 'veto' })
  expect(screen.getByText(/didn't record this team's map vetoes/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Show all games' }))
  expect(navigate.mock.calls[0][0].search).toEqual({ window: 'all' })
})

it('says plainly that a window has no round detail, even with a map cut', () => {
  search = { map: 'lotus' }
  show('no_round_detail', { team: 'a', window: 'patches-13.01-13.02', map: 'lotus' })
  expect(screen.getByRole('alert').textContent).toContain(
    'No round detail in this window: these games come from result-only data. Pick an earlier window.',
  )
  expect(screen.getByRole('button', { name: 'Show all games' })).toBeTruthy()
})
