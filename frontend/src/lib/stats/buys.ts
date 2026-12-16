import type { BuyKind, BuyRecord, BuyView, Rate } from '@/api/generated'
import { percent, solid } from './rate'

export const STRONG_SHARE = 60
export const WEAK_SHARE = 40

export type ShareTone = 'strong' | 'weak' | undefined

export function shareTone(rate: Rate): ShareTone {
  if (!solid(rate)) return undefined
  const share = percent(rate)
  if (share >= STRONG_SHARE) return 'strong'
  return share <= WEAK_SHARE ? 'weak' : undefined
}

export const matchupRate = (view: BuyView, buy: BuyKind, versus: BuyKind) =>
  view.matchups.find((m) => m.buy === buy && m.versus === versus)?.won

const credits = (n: number) => n.toLocaleString('en')

export function loadoutBounds(record: BuyRecord | undefined) {
  if (!record) return ''
  const { loadout_from: from, loadout_below: below } = record
  if (below === null || below === undefined) return from ? `${credits(from)} credits or more` : ''
  return from ? `${credits(from)} to ${credits(below)} credits` : `under ${credits(below)} credits`
}
