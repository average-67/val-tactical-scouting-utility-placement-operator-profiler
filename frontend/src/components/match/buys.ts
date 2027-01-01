import type { Buy } from '@/api/generated'
import type { TipRow } from '@/lib/stats/tip'
import { BUY } from '@/lib/text/format'

const credits = (value: number) => `${value.toLocaleString('en-US')} credits`

const wordOf = ({ kind }: Buy) => (kind === 'pistol' ? 'Pistol round' : kind && BUY[kind])

export const boughtText = (buy: Buy) =>
  [wordOf(buy), buy.loadout !== null && buy.loadout.toLocaleString('en-US')]
    .filter(Boolean)
    .join(' ')

export const boughtRow = (name: string, buy: Buy): TipRow[] =>
  buy.loadout === null
    ? []
    : [{ name: `${name} bought`, value: credits(buy.loadout), note: wordOf(buy) || undefined }]
