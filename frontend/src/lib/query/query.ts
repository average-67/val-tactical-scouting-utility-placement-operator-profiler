import {
  type DefaultError,
  type DefaultedQueryObserverOptions,
  type QueryKey,
  QueryClient,
  type QueryObserverOptions,
} from '@tanstack/react-query'
import { teamFromPath } from '@/lib/nav/nav'

export function teamsOf(key: QueryKey) {
  const [path, params] = key as [unknown, Record<string, unknown> | undefined]
  const team = typeof path === 'string' ? teamFromPath(path) : undefined
  if (team === undefined) return JSON.stringify(key.filter((k) => !k || typeof k !== 'object'))
  return `${team}|${params?.opponent ?? ''}|${params?.against ?? ''}|${params?.map ?? ''}`
}

function withoutUnset(key: QueryKey): QueryKey {
  const [path, params, ...rest] = key
  if (!params || typeof params !== 'object' || Array.isArray(params)) return key
  const set = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined))
  return Object.keys(set).length ? [path, set, ...rest] : [path, ...rest]
}

const partOf = (key: QueryKey) => String(key[0]).split('/')[4]

export const isApi = (key: QueryKey) => typeof key[0] === 'string' && key[0].startsWith('/api/')

/**
 * A new filter keeps the last answer in place until the next one is in, so nothing jumps. If that takes over 400 ms, the
 * figures fade out until then (`data-settling` in motion.css): a number does not stay under a filter it does not belong to.
 */
export class ScoutClient extends QueryClient {
  defaultQueryOptions<
    TQueryFnData = unknown,
    TError = DefaultError,
    TData = TQueryFnData,
    TQueryData = TQueryFnData,
    TQueryKey extends QueryKey = QueryKey,
    TPageParam = never,
  >(
    options:
      | QueryObserverOptions<TQueryFnData, TError, TData, TQueryData, TQueryKey, TPageParam>
      | DefaultedQueryObserverOptions<TQueryFnData, TError, TData, TQueryData, TQueryKey>,
  ): DefaultedQueryObserverOptions<TQueryFnData, TError, TData, TQueryData, TQueryKey> {
    const o = super.defaultQueryOptions(
      options.queryKey
        ? { ...options, queryKey: withoutUnset(options.queryKey) as typeof options.queryKey }
        : options,
    )
    const path = o.queryKey?.[0]
    if (o.placeholderData !== undefined || typeof path !== 'string') return o
    if (o.enabled === false || !teamFromPath(path)) return o
    const who = teamsOf(o.queryKey)
    const part = partOf(o.queryKey)
    return {
      ...o,
      placeholderData: (prev: TQueryData | undefined, q?: { queryKey: QueryKey }) =>
        q && partOf(q.queryKey) === part && teamsOf(q.queryKey) === who ? prev : undefined,
    } as typeof o
  }
}

export const staleUnlessOk = (ms: number) => (q: { state: { data: unknown } }) => {
  const status = (q.state.data as { status?: unknown } | undefined)?.status
  return typeof status === 'number' && status !== 200 ? 0 : ms
}

/** For answers that never change while the page is open. A failed one is asked again. */
export const once = { query: { staleTime: staleUnlessOk(Infinity) } }
