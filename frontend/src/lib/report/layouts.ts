import type { Draft } from './report-store'

/** A ready sheet: the blocks it shows (absent: all of them), and their widths where they differ from the usual ones. */
export type ReadyLayout = {
  id: string
  label: string
  sections?: string[]
  size?: Record<string, number>
}

const offOf = (l: ReadyLayout, known: string[]) =>
  l.sections ? known.filter((id) => !l.sections!.includes(id)) : []

/** The coach's own blocks, texts and order stay; undo brings the old sheet back. */
export const applyLayout = (d: Draft, l: ReadyLayout, known: string[]): Draft => ({
  ...d,
  size: {
    ...Object.fromEntries(Object.entries(d.size).filter(([id]) => !known.includes(id))),
    ...l.size,
  },
  hidden: [...d.hidden.filter((id) => !known.includes(id)), ...offOf(l, known)],
})

export const layoutOf = (d: Draft, layouts: ReadyLayout[], known: string[]) =>
  layouts.find((l) => {
    const off = offOf(l, known)
    return known.every((id) => d.hidden.includes(id) === off.includes(id))
  })?.id
