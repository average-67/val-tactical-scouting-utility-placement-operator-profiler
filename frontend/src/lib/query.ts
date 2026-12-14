import { type DefaultError, type DefaultedQueryObserverOptions, type QueryKey, QueryClient, type QueryObserverOptions } from '@tanstack/react-query'
import { teamFromPath } from './nav'

export function teamsOf(key: QueryKey) {
  const [path, params] = key as [unknown, Record<string, unknown> | undefined]
  const team = typeof path === 'string' ? teamFromPath(path) : undefined
  if (team === undefined) return JSON.stringify(key.filter((k) => !k || typeof k !== 'object'))
  return `${team}|${params?.opponent ?? ''}|${params?.against ?? ''}|${params?.map ?? ''}`
}

export function withoutUnset(key: QueryKey): QueryKey {
  const [path, params, ...rest] = key
  if (!params || typeof params !== 'object' || Array.isArray(params)) return key
  const set = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined))
  return Object.keys(set).length ? [path, set, ...rest] : [path, ...rest]
}

export const isApi = (key: QueryKey) => typeof key[0] === 'string' && key[0].startsWith('/api/')

/**
 * A page keeps its last answer while a filter changes, so it does not blink. A new team or opponent shows loading instead:
 * the old team's numbers never sit under the new name.
 */
export class ScoutClient extends QueryClient {
  defaultQueryOptions<TQueryFnData = unknown, TError = DefaultError, TData = TQueryFnData, TQueryData = TQueryFnData, TQueryKey extends QueryKey = QueryKey, TPageParam = never>(
    options: QueryObserverOptions<TQueryFnData, TError, TData, TQueryData, TQueryKey, TPageParam> | DefaultedQueryObserverOptions<TQueryFnData, TError, TData, TQueryData, TQueryKey>,
  ): DefaultedQueryObserverOptions<TQueryFnData, TError, TData, TQueryData, TQueryKey> {
    const o = super.defaultQueryOptions(options.queryKey ? { ...options, queryKey: withoutUnset(options.queryKey) as typeof options.queryKey } : options)
    if (o.placeholderData !== undefined || !o.queryKey) return o
    const who = teamsOf(o.queryKey)
    return { ...o, placeholderData: (prev: TQueryData | undefined, q?: { queryKey: QueryKey }) => (q && teamsOf(q.queryKey) === who ? prev : undefined) } as typeof o
  }
}

export const staleUnlessOk = (ms: number) => (q: { state: { data: unknown } }) => {
  const status = (q.state.data as { status?: unknown } | undefined)?.status
  return typeof status === 'number' && status !== 200 ? 0 : ms
}
