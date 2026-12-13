import { useReducer, useRef } from 'react'

export function usePin(deps: readonly unknown[]) {
  const key = deps.join('|')
  const box = useRef<{ key: string; id: string }>(undefined)
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  if (box.current && box.current.key !== key) box.current = undefined
  const setPin = (id?: string) => {
    box.current = id ? { key, id } : undefined
    rerender()
  }
  return [box.current?.id, setPin] as const
}
