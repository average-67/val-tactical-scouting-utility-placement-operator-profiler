import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it } from 'vitest'
import { useSettling } from '@/hooks/screen/use-settling'

const mount = (path: string, meta?: Record<string, unknown>) => {
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(
    () => {
      const q = useQuery({
        queryKey: [path],
        queryFn: () => new Promise<string>(() => {}),
        placeholderData: 'old',
        meta,
      })
      return { old: q.isPlaceholderData, settling: useSettling() }
    },
    { wrapper },
  ).result
}

it('fades the page while one of its answers is old', async () => {
  const page = mount('/api/teams/a/players')
  await waitFor(() => expect(page.current).toEqual({ old: true, settling: true }))
})

it.each(['/api/teams/a/history', '/api/teams/a/replay/x', '/api/draft/board'])(
  'leaves %s to its own card',
  async (path) => {
    const page = mount(path)
    await waitFor(() => expect(page.current.old).toBe(true))
    expect(page.current.settling).toBe(false)
  },
)

it('leaves an answer to the card that asked to fade alone', async () => {
  const page = mount('/api/teams/a/habits', { ownFade: true })
  await waitFor(() => expect(page.current.old).toBe(true))
  expect(page.current.settling).toBe(false)
})
