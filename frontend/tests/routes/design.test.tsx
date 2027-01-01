import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { STATES } from '@/components/design/spec'
import { Route } from '@/routes/design'

HTMLCanvasElement.prototype.getContext = () => null
vi.stubGlobal('scrollTo', () => {})
vi.stubGlobal('fetch', () => new Promise(() => {}))
vi.stubGlobal('matchMedia', () => ({
  matches: false,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
}))
for (const name of ['ResizeObserver', 'IntersectionObserver'])
  vi.stubGlobal(
    name,
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )

it('opens in every state of its samples', { timeout: 60_000 }, async () => {
  const root = createRootRoute()
  const { component } = Route.options
  const page = createRoute({ getParentRoute: () => root, path: '/design', component })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ['/design'] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  )
  await screen.findByText('Design system', {}, { timeout: 30_000 })
  for (const [, name] of STATES) {
    fireEvent.click(screen.getByText(name, { selector: 'nav button' }))
    expect(screen.getByText('Design system')).toBeTruthy()
  }
})
