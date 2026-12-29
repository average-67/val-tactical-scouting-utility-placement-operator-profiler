import { useState } from 'react'
import { scoreOf, type Turn } from '@/lib/forecast/score'
import { useKept } from './use-kept'

/** Calls the steps of a past series one by one: a step stays closed until you have named one. */
export function useCalls<T extends Turn>(series: string, turns: T[]) {
  const [calls, setCalls] = useKept<string[]>(`calls ${series}`, [])
  const [open, setOpen] = useKept(`call open ${series}`, true)
  const [chosen, choose] = useState<string>()
  const at = open ? calls.length : calls.length - 1
  return {
    turn: turns.at(at),
    no: at + 1,
    open,
    chosen,
    choose,
    said: calls.at(-1) ?? '',
    score: scoreOf(turns, calls),
    over: calls.length === turns.length,
    call(name = chosen) {
      if (!name) return
      setCalls([...calls, name])
      choose(undefined)
      setOpen(false)
    },
    next: () => setOpen(true),
    again() {
      setCalls([])
      setOpen(true)
    },
  }
}

export type Calls = ReturnType<typeof useCalls>
