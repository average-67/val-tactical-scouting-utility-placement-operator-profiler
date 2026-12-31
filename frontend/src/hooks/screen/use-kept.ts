import { useEffect, useState } from 'react'
import { keep, keptHere } from '@/lib/app/kept/kept'

export function useKept<T>(name: string, start: T) {
  const [value, setValue] = useState<T>(() => (keptHere(name) as T | undefined) ?? start)
  useEffect(() => keep(name, value), [name, value])
  return [value, setValue] as const
}
