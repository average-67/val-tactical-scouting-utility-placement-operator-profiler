import { MutationCache, QueryCache, QueryClientProvider } from '@tanstack/react-query'
import {
  createRouter,
  parseSearchWith,
  RouterProvider,
  stringifySearchWith,
} from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import './styles/motion.css'
import { setApiDown } from './components/errors/api-down'
import { NotFound, RouteError } from './components/errors/not-found'
import { Background } from './components/app/background'
import { PageScrollbar } from './components/app/page-scrollbar'
import { ScrollCues } from './components/app/scroll-cues'
import { startReveal } from './lib/app/reveal'
import { viewChanger } from './lib/app/view-change'
import { followEdge } from './lib/app/edge-light'
import { keepPlaces } from './lib/app/hold-place'
import { keepChoices } from './lib/app/kept'
import { hideFocusAfterPointer } from './lib/app/pointer-focus'
import { isApi, ScoutClient, staleUnlessOk } from './lib/query/query'
import { routeTree } from './routeTree.gen'
import { readStored, writeStored } from './lib/app/storage'
import { FEATURED } from './lib/nav/nav'

const queryClient = new ScoutClient({
  queryCache: new QueryCache({
    onError: (_, q) => isApi(q.queryKey) && setApiDown(true),
    onSuccess: (_, q) => isApi(q.queryKey) && setApiDown(false),
  }),
  mutationCache: new MutationCache({
    onError: () => setApiDown(true),
    onSuccess: () => setApiDown(false),
  }),
  defaultOptions: {
    queries: {
      staleTime: staleUnlessOk(5 * 60_000),
      refetchOnWindowFocus: false,
      retry: 1,
      retryDelay: 400,
    },
  },
})

// a new build removes the old chunks: reload once, never in a loop
window.addEventListener('vite:preloadError', () => {
  const last = Number(readStored('chunk-reload', true))
  if (Date.now() - last < 10_000 || !writeStored('chunk-reload', String(Date.now()), true)) return
  window.location.reload()
})

hideFocusAfterPointer()
followEdge()

document.addEventListener('dragstart', (e) => {
  if (e.target instanceof HTMLImageElement) e.preventDefault()
})

startReveal({
  isFetching: () =>
    queryClient.isFetching({ type: 'active', predicate: (q) => q.state.data === undefined }),
  subscribe: (fn) => queryClient.getQueryCache().subscribe(fn),
})

let rendered = { path: window.location.pathname, jump: 0 }

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
  scrollRestoration: ({ location: { pathname, hash, state } }) => {
    const { path, jump } = rendered
    rendered = { path: pathname, jump: hash ? state.__TSR_index : 0 }
    return pathname !== path || state.__TSR_index < jump
  },
  defaultNotFoundComponent: () => <NotFound tools={FEATURED} />,
  defaultErrorComponent: RouteError,
  stringifySearch: stringifySearchWith((v) => (typeof v === 'string' ? v : JSON.stringify(v))),
  parseSearch: parseSearchWith((v) => v),
})

keepPlaces(router)
keepChoices(router)
// the router's own way in: it calls this around every commit
const change = viewChanger(() => queryClient.isFetching() > 0)
router.startViewTransition = change as typeof router.startViewTransition

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Background />
      <PageScrollbar />
      <ScrollCues />
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
