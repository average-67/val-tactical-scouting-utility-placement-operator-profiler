import { useEffect } from 'react'
import { useKept } from '@/hooks/screen/use-kept'

export function usePin(deps: readonly unknown[]) {
  const key = deps.join('|')
  const [pinned, setPinned] = useKept<{ key: string; id: string } | undefined>('pin', undefined)
  const stale = pinned !== undefined && pinned.key !== key
  useEffect(() => {
    if (stale) queueMicrotask(() => setPinned(undefined))
  }, [stale, setPinned])
  const setPin = (id?: string) => setPinned(id ? { key, id } : undefined)
  return [stale ? undefined : pinned?.id, setPin] as const
}
