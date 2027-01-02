import type { Share } from '@/api/generated'
import type { BlockRow } from '@/lib/report/csv'

export type NextStep = { note: string; title: string; share?: Share }

export type Key = {
  k: string
  verb: string
  title: string
  counts: string
  why: string
  share: Share
  unit: string
  next?: NextStep
}

export const keyRows = (keys: Key[]): BlockRow[] =>
  keys.map((x) => ({
    keys: [x.k],
    item: x.title,
    itemKey: `${x.k}:name`,
    detail: [
      { k: `${x.k}:label`, text: x.verb },
      { k: `${x.k}:sub`, text: x.counts },
      { text: x.why },
      { text: x.next && `${x.next.note}: ${x.next.title}` },
    ],
    share: x.share,
    unit: x.unit,
  }))
