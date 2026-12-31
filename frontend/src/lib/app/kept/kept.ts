import type { AnyRouter } from '@tanstack/react-router'
import { readStored, writeStored } from './storage'

type Choices = Record<string, unknown>

const STORE = 'kept-choices'
const SCROLL = 'scroll'
const left: Record<string, Choices> = JSON.parse(readStored(STORE, true) ?? '{}')
const live: Choices = {}

const entry = (): string | undefined => window.history.state?.__TSR_key

export const keptHere = (name: string) => left[entry() ?? '']?.[name]
export const keptScroll = () => keptHere(SCROLL) as number | undefined

export function keep(name: string, choice: unknown) {
  live[name] = choice
  return () => {
    delete live[name]
  }
}

export function keepChoices(router: Pick<AnyRouter, 'subscribe'>) {
  const save = (key?: string) => {
    if (key) left[key] = { ...live, [SCROLL]: window.scrollY }
  }
  router.subscribe('onBeforeLoad', ({ fromLocation }) => save(fromLocation?.state.__TSR_key))
  window.addEventListener('pagehide', () => {
    save(entry())
    writeStored(STORE, JSON.stringify(left), true)
  })
}
