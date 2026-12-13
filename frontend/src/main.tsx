import { MutationCache, QueryCache, QueryClient, keepPreviousData, QueryClientProvider } from '@tanstack/react-query'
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
import { routeTree } from './routeTree.gen'
import { FEATURED } from './lib/nav'

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: () => setApiDown(true), onSuccess: () => setApiDown(false) }),
  mutationCache: new MutationCache({ onError: () => setApiDown(true), onSuccess: () => setApiDown(false) }),
  defaultOptions: { queries: { placeholderData: keepPreviousData, staleTime: 5 * 60_000, refetchOnWindowFocus: false, retry: 1, retryDelay: 400 } },
})

if (matchMedia('(prefers-reduced-motion: no-preference)').matches && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('rv')
  const io = new IntersectionObserver((entries) => {
    let batch = 0
    for (const e of entries) {
      if (!e.isIntersecting) continue
      const card = e.target as HTMLElement
      card.style.setProperty('--i', String(Math.min(batch++, 5)))
      card.classList.add('in')
      io.unobserve(card)
    }
  }, { rootMargin: '0px 0px -8% 0px' })
  new MutationObserver(() => document.querySelectorAll('.bg-card.rounded-lg:not(.chip-in):not(.in)').forEach((c) => io.observe(c))).observe(document.body, { childList: true, subtree: true })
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
