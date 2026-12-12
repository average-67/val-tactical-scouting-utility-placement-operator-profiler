import { MutationCache, QueryCache, QueryClientProvider } from '@tanstack/react-query'
import { createRouter, parseSearchWith, RouterProvider, stringifySearchWith } from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './report-editor.css'
import './motion.css'
import { NotFound, RouteError, setApiDown } from './components/scout/error-screens'
import { PixelMap } from './components/scout/pixel-map'
import { isApi, ScoutClient } from './lib/query'
import { routeTree } from './routeTree.gen'

// Keep the last answer on screen while a new filter loads (ScoutClient: not across teams), and don't refetch what was just read.
// A thrown fetch to this app's API means the data server did not answer; the banner in the shell shows it until an answer arrives.
const queryClient = new ScoutClient({
  queryCache: new QueryCache({ onError: (_, q) => isApi(q.queryKey) && setApiDown(true), onSuccess: (_, q) => isApi(q.queryKey) && setApiDown(false) }),
  mutationCache: new MutationCache({ onError: () => setApiDown(true), onSuccess: () => setApiDown(false) }),
  defaultOptions: { queries: { staleTime: 5 * 60_000, refetchOnWindowFocus: false, retry: 1, retryDelay: 400 } },
})
const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultNotFoundComponent: () => <NotFound tools={[{ to: '/operator', label: 'Operator' }, { to: '/maps/utility', label: 'Utility' }]} />,
  defaultErrorComponent: RouteError,
  // plain text in the URL (?window=2026, not ?window=%222026%22); every page reads its search values as text
  stringifySearch: stringifySearchWith((v) => (typeof v === 'string' ? v : JSON.stringify(v))),
  parseSearch: parseSearchWith((v) => v),
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <PixelMap />
      <MotionConfig reducedMotion="user">
        <RouterProvider router={router} />
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
)
