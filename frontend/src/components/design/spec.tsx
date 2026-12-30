import { createContext, type ReactNode, useContext } from 'react'
import type { Share } from '@/api/generated'
import { Block, Note } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { MARKS } from './sample'
import type { GlyphName } from '@/lib/game/glyphs'

export const STATES = [
  ['ready', 'Full'],
  ['few', 'Few games'],
  ['none', 'No games'],
  ['loading', 'Loading'],
] as const
export type SampleState = (typeof STATES)[number][0]

const StateCtx = createContext<SampleState>('ready')
export const SampleStates = StateCtx.Provider

const FEW = 5

export const useSampleState = () => useContext(StateCtx)

/** An example share in the chosen state: as given, out of five games, or out of none. */
export function useSample() {
  const state = useSampleState()
  return ([count, total]: readonly [count: number, total: number]): Share =>
    state === 'none'
      ? { count: 0, total: 0 }
      : state === 'few'
        ? { count: Math.round((FEW * count) / total), total: FEW }
        : { count, total }
}

type SpecProps = {
  mark?: GlyphName
  /** the question it answers on a page */
  title: string
  /** the part in the code */
  part: string
  /** when to take it */
  use: string
  more?: string
  /** the pages leave it out when there are no games */
  needs?: boolean
  controls?: ReactNode
  test?: ReactNode
  few?: string
  children: ReactNode
}

/** One part of the kit in a card of the app: its name in the corner, when to use it behind the title. */
export function Spec({
  mark = MARKS[0],
  title,
  part,
  use,
  more,
  needs,
  children,
  ...card
}: SpecProps) {
  const state = useContext(StateCtx)
  return (
    <Block
      mark={mark}
      title={title}
      lead={use}
      sub={more}
      aside={<code className="break-words whitespace-normal">{part}</code>}
      {...card}
    >
      {state === 'loading' ? (
        <Skeleton aria-label="Loading" className="h-full min-h-32" />
      ) : needs && state === 'none' ? (
        <Note>Left out when there are no games.</Note>
      ) : (
        children
      )}
    </Block>
  )
}
