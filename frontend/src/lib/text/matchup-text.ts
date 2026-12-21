import type { Share } from '@/api/generated'

export const biggestMark = (top?: Share, unit = 'rounds') =>
  top ? `biggest mark: ${top.count} of ${top.total} ${unit}` : 'no marks yet'

export const unmatchedNote = (unmatched: number, total: number) =>
  unmatched > 0
    ? `${unmatched} of their ${total} spots have no attack cast of ours near them (8 or more casts needed).`
    : undefined
