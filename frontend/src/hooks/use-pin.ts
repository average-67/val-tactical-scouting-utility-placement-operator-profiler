import { useEffect, useState } from 'react'

export function usePin(deps: readonly unknown[]) {
  const key = deps.join('|')
  const [pinned, setPinned] = useState<{ key: string; id: string }>()
  const stale = pinned !== undefined && pinned.key !== key
  useEffect(() => {
    if (stale) queueMicrotask(() => setPinned(undefined))
  }, [stale])
  const setPin = (id?: string) => setPinned(id ? { key, id } : undefined)
  return [stale ? undefined : pinned?.id, setPin] as const
}
