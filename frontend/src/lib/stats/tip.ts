import { APP } from '@/lib/game/app'
import { capitalise } from '@/lib/text/format'
import { countText, GREY_UNDER, isSmall, pct, type Share, shareText, wholePercent } from './shapes'

type Line = string | false | null | undefined

/** The text of a `data-tip`: what the number is, then a line each for its games, the league and what it means. */
export const tip = (title: string, ...lines: Line[]) => [title, ...lines.filter(Boolean)].join('\n')

export const fewNote = (cases: number) => (cases < GREY_UNDER ? `, fewer than ${GREY_UNDER}` : '')

export const gamesLine = (s: Share, unit?: string) =>
  s.total === 0 ? 'None in this window' : `${shareText(s, unit)}${fewNote(s.total)}`

type League = Share | number | null

export function pointsLine(own: number, other: number, who: string, games = '') {
  const gap = Math.round(own) - Math.round(other)
  const size = `${Math.abs(gap)} ${Math.abs(gap) === 1 ? 'point' : 'points'}`
  const than = gap === 0 ? 'Same as' : `${size} ${gap > 0 ? 'more' : 'less'} than`
  return `${than} ${who} (${wholePercent(other)}${games && `, ${games}`})`
}

/** "9 points more than the league (50%, 200 games)"; under 8 games of their own only "The league: 50% (200 games)". */
export function againstLine(
  s: Share,
  league?: League,
  name = 'the league',
  unit: string = APP.unit,
) {
  const other =
    typeof league === 'number' ? league : league && !isSmall(league) ? pct(league) : undefined
  if (other === undefined) return undefined
  const who = name === 'league' ? 'the league' : name
  const games = typeof league === 'object' && league ? `${countText(league.total)} ${unit}` : ''
  if (isSmall(s)) return `${capitalise(who)}: ${wholePercent(other)}${games && ` (${games})`}`
  return pointsLine(pct(s), other, who, games)
}

export function gapPoints(own: number, league: number) {
  const gap = Math.round(own) - Math.round(league)
  if (gap === 0) return 'same'
  return `${gap > 0 ? '▲' : '▼'} ${Math.abs(gap)} ${Math.abs(gap) === 1 ? 'pt' : 'pts'}`
}

/** "0.3 more than the league (8.8)" for a measure that is not a share of games. */
export function gapLine(
  value: number,
  league: number | null | undefined,
  fmt: (v: number) => string,
  name = 'the league',
) {
  if (league == null) return undefined
  if (fmt(value) === fmt(league)) return `Same as ${name} (${fmt(league)})`
  const shown = Number(fmt(value)) - Number(fmt(league))
  const gap = Math.abs(Number.isNaN(shown) ? value - league : shown)
  return `${fmt(gap)} ${value > league ? 'more' : 'less'} than ${name} (${fmt(league)})`
}

export const shareTip = (title: string, s: Share, league?: League, unit?: string) =>
  tip(title, gamesLine(s, unit), againstLine(s, league, undefined, unit))
