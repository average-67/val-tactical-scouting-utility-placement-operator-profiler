import type { Rate } from '@/api/generated'

export const biggestMark = (top?: Rate) =>
  top ? `biggest mark: ${top.x}/${top.n} ${top.unit}` : 'no marks yet'

export const unmatchedNote = (unmatched: number, total: number) =>
  unmatched > 0
    ? `${unmatched}/${total} of their spots have no attack cast of ours near them (8 or more casts needed).`
    : undefined
