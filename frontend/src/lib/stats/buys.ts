import type { BuyKind, BuyRecord, BuyView } from '@/api/generated'

export const matchupRate = (view: BuyView, buy: BuyKind, versus: BuyKind) =>
  view.matchups.find((m) => m.buy === buy && m.versus === versus)?.won

const credits = (n: number) => n.toLocaleString('en')

export function loadoutBounds(record: BuyRecord | undefined) {
  if (!record) return ''
  const { loadout_from: from, loadout_below: below } = record
  if (below === null || below === undefined) return from ? `${credits(from)} credits or more` : ''
  return from ? `${credits(from)} to ${credits(below)} credits` : `under ${credits(below)} credits`
}
