import type { Rate, ReviewLine } from '@/api/generated'

export const spotsNote = (held: Rate) =>
  held.hidden
    ? 'hidden: too few games to publish'
    : held.n === 0
      ? 'no known spots'
      : `${held.x}/${held.n} spots`

export function reviewLead(held: Rate, league: Rate, opponent: string): string {
  if (held.hidden) return 'hidden: too few games to publish'
  if (held.n === 0) return `No spot was known before the series against ${opponent}.`
  const count = `Against ${opponent}, ${held.x}/${held.n} known spots showed up. The league's rates would have guessed ${league.x}/${league.n}.`
  if (held.thin) return count
  const than =
    held.x > league.x
      ? 'More than the league guessed.'
      : held.x < league.x
        ? 'Fewer than the league guessed.'
        : 'Same as the league guessed.'
  return `${count} ${than}`
}

export function byMap(lines: ReviewLine[]): [string, ReviewLine[]][] {
  const maps = new Map<string, ReviewLine[]>()
  for (const line of lines) maps.set(line.map, [...(maps.get(line.map) ?? []), line])
  return [...maps]
}
