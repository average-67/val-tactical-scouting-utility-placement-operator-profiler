import { useState } from 'react'
import { useKept } from './use-kept'
import { calledOf, type Turn, useTally } from '@/lib/forecast/score'

/** Calls the steps of a past series one by one: a step stays closed until you name one, or ask to see them all. */
export function useCalls<T extends Turn>(turns: T[], series: string) {
  const { calls, add, drop } = useTally()
  const of = (t: T) => calls[`${series}|${t.id}`]
  const [no, setNo] = useKept(`step of ${series}`, turns.filter(of).length)
  const [chosen, choose] = useState<string>()
  const turn = turns.at(no)
  const said = turn && of(turn)
  return {
    turn,
    no: no + 1,
    of: turns.length,
    /** each step of the series, once called */
    calls: turns.map(of),
    said,
    chosen,
    choose,
    call(name = chosen) {
      if (!turn || !name) return
      add(`${series}|${turn.id}`, calledOf(turn, name))
      choose(undefined)
    },
    next: () => setNo(no + 1),
    showAll: () => setNo(turns.length),
    again() {
      drop(`${series}|`)
      choose(undefined)
      setNo(0)
    },
  }
}

export type Calls = ReturnType<typeof useCalls>
