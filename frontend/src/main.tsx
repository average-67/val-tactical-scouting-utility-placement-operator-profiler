import { QueryClient, keepPreviousData, QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './report-editor.css'
import './motion.css'
import { PixelMap } from './components/scout/pixel-map'
import { routeTree } from './routeTree.gen'

// Keep the last answer on screen while a new filter loads, and don't refetch what was just read.
const queryClient = new QueryClient({
  defaultOptions: { queries: { placeholderData: keepPreviousData, staleTime: 5 * 60_000, refetchOnWindowFocus: false } },
})
const router = createRouter({ routeTree, context: { queryClient } })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <PixelMap />
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
