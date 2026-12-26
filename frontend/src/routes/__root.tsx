import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, stripSearchParams } from '@tanstack/react-router'
import type { PageSearch } from '@/lib/nav/page-search'
import { AppShell } from '@/components/app/shell'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  search: { middlewares: [stripSearchParams<PageSearch>({ window: 'all' })] },
  component: AppShell,
})
