import type { Share } from '@/api/generated'
import type { BlockRow } from '@/lib/report/csv'

export type Key = {
  k: string
  title: string
  why: string
  plan: string
  share: Share
  unit: string
}

export const keyRows = (keys: Key[]): BlockRow[] =>
  keys.map((x) => ({
    keys: [x.k],
    item: x.title,
    itemKey: `${x.k}:title`,
    detail: [
      { k: `${x.k}:why`, text: x.why },
      { k: `${x.k}:plan`, text: x.plan },
    ],
    share: x.share,
    unit: x.unit,
  }))
