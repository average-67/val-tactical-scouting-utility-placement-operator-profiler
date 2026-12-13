import { MutationCache, QueryCache, QueryClientProvider } from '@tanstack/react-query'
import { createRouter, parseSearchWith, RouterProvider, stringifySearchWith } from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './motion.css'
import { NotFound, RouteError, setApiDown } from './components/scout/error-screens'
import { Backdrop } from './components/scout/backdrop/backdrop'
import { startReveal } from './lib/reveal'
import { isApi, ScoutClient, staleUnlessOk } from './lib/query'
import { routeTree } from './routeTree.gen'
import { FEATURED } from './lib/nav'

// A thrown fetch to this app's API means the data server did not answer; the banner in the shell shows it until an answer arrives.
const queryClient = new ScoutClient({
  queryCache: new QueryCache({ onError: (_, q) => isApi(q.queryKey) && setApiDown(true), onSuccess: (_, q) => isApi(q.queryKey) && setApiDown(false) }),
  mutationCache: new MutationCache({ onError: () => setApiDown(true), onSuccess: () => setApiDown(false) }),
  defaultOptions: { queries: { staleTime: staleUnlessOk(5 * 60_000), refetchOnWindowFocus: false, retry: 1, retryDelay: 400 } },
})

startReveal({ isFetching: () => queryClient.isFetching(), subscribe: (fn) => queryClient.getQueryCache().subscribe(fn) })

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultNotFoundComponent: () => <NotFound tools={FEATURED} />,
  defaultErrorComponent: RouteError,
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
      <Backdrop />
      <MotionConfig reducedMotion="user">
        <RouterProvider router={router} />
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
)
