import { MutationCache, QueryCache, QueryClientProvider } from '@tanstack/react-query'
import { createRouter, parseSearchWith, RouterProvider, stringifySearchWith } from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './report-editor.css'
import './motion.css'
import { NotFound, RouteError, setApiDown } from './components/scout/error-screens'
import { Backdrop } from './components/scout/backdrop/backdrop'
import { KeyCast } from './components/scout/key-cast'
import { isApi, ScoutClient } from './lib/query'
import { routeTree } from './routeTree.gen'
import { FEATURED } from './lib/nav'

// Keep the last answer on screen while a new filter loads (ScoutClient: not across teams), and don't refetch what was just read.
// A thrown fetch to this app's API means the data server did not answer; the banner in the shell shows it until an answer arrives.
const queryClient = new ScoutClient({
  queryCache: new QueryCache({ onError: (_, q) => isApi(q.queryKey) && setApiDown(true), onSuccess: (_, q) => isApi(q.queryKey) && setApiDown(false) }),
  mutationCache: new MutationCache({ onError: () => setApiDown(true), onSuccess: () => setApiDown(false) }),
  defaultOptions: { queries: { staleTime: 5 * 60_000, refetchOnWindowFocus: false, retry: 1, retryDelay: 400 } },
})

if (matchMedia('(prefers-reduced-motion: no-preference)').matches && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('rv')
  const MAX_HOLD_MS = 1500
  const held = new Set<HTMLElement>()
  const heldOnce = new WeakSet<HTMLElement>()
  let holdTimer: number | undefined
  const release = () => {
    clearTimeout(holdTimer)
    holdTimer = undefined
    const cards = [...held].filter((c) => c.isConnected).sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    held.clear()
    cards.forEach((c) => io.observe(c))
  }
  const io = new IntersectionObserver((entries) => {
    let batch = 0
    for (const e of entries) {
      if (!e.isIntersecting) continue
      const card = e.target as HTMLElement
      io.unobserve(card)
      if (queryClient.isFetching() > 0 && !heldOnce.has(card)) {
        held.add(card)
        heldOnce.add(card)
        holdTimer ??= window.setTimeout(release, MAX_HOLD_MS)
        continue
      }
      card.style.setProperty('--i', String(Math.min(batch++, 5)))
      card.classList.add('in')
    }
  }, { rootMargin: '0px 0px -8% 0px' })
  queryClient.getQueryCache().subscribe(() => {
    if (held.size > 0 && queryClient.isFetching() === 0) queueMicrotask(() => queryClient.isFetching() === 0 && release())
  })
  new MutationObserver(() => document.querySelectorAll(':is(.bg-card.rounded-lg:not(.chip-in), .reveal):not(.reveal *):not(.in)').forEach((c) => held.has(c as HTMLElement) || io.observe(c))).observe(document.body, { childList: true, subtree: true })
}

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
      <KeyCast />
      <MotionConfig reducedMotion="user">
        <RouterProvider router={router} />
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
)
