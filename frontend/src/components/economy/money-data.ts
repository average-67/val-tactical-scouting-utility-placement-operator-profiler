import type { Money, MoneyLeague } from '@/api/generated'
import { GREY_UNDER } from '@/lib/stats/shapes'
import { gapLine, tip } from '@/lib/stats/tip'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'

export const MoneyKind = { gear: 'gear', left: 'left' } as const
export type MoneyKind = (typeof MoneyKind)[keyof typeof MoneyKind]

const MIDDLE = 'rounds 4 to 11'

const toHundred = (v: number) => Math.round(v / 100) * 100

const inThousands = (v: number, options?: Intl.NumberFormatOptions) =>
  `${(toHundred(v) / 1000).toLocaleString('en-US', { minimumFractionDigits: 1, ...options })}k`

export const amountText = (amount: number) => inThousands(amount)

const creditsText = (v: number) => toHundred(v).toLocaleString('en-US')

const leagueMaps = (league: MoneyLeague) =>
  `, ${league.name ?? 'the league'} ${unitCount(league.maps)}`

export const isThin = (money: Money, league: MoneyLeague, round: number) =>
  Math.min(money.maps_by_round[round], league.maps) < GREY_UNDER

export function gapAt(money: Money, league: MoneyLeague, kind: MoneyKind, round: number) {
  const [mine, rest] = [money[kind].by_round[round], league[kind].by_round[round]]
  return mine == null || rest == null ? null : toHundred(mine) - toHundred(rest)
}

export const gapText = (gap: number) => (gap ? inThousands(gap, { signDisplay: 'always' }) : '0')

export function widestGap(rounds: { gap: number | null; thin: boolean }[]) {
  const sizes = rounds.map((r) => (r.thin ? 0 : Math.abs(r.gap ?? 0)))
  const widest = Math.max(...sizes)
  return widest ? sizes.indexOf(widest) : -1
}

export function moneyCaption(money: Money, league: MoneyLeague, kind: MoneyKind) {
  const [mine, rest] = [money[kind].middle, league[kind].middle]
  const team = `${capitalise(MIDDLE)}: ${mine == null ? 'not played' : creditsText(mine)}`
  return rest == null ? team : `${team}, ${league.name ?? 'the league'} ${creditsText(rest)}`
}

export function roundTip(money: Money, league: MoneyLeague, kind: MoneyKind, round: number) {
  const [mine, rest] = [money[kind].by_round[round], league[kind].by_round[round]]
  const beside = league.name ?? 'the league'
  const theirs = rest != null && `${capitalise(beside)}: ${creditsText(rest)}`
  const title = `Round ${round + 1}`
  if (mine == null)
    return tip(`${title}: not played`, theirs && `${theirs}, ${unitCount(league.maps)}`)
  const few = money.maps_by_round[round] < GREY_UNDER
  return tip(
    `${title}: ${kind === MoneyKind.gear ? `gear worth ${creditsText(mine)} credits` : `${creditsText(mine)} credits left`}`,
    isThin(money, league, round)
      ? theirs
      : gapLine(toHundred(mine), rest == null ? rest : toHundred(rest), creditsText, beside),
    `${unitCount(money.maps_by_round[round])}${few ? ', few games' : ''}${rest == null ? '' : leagueMaps(league)}`,
  )
}

export const halfOf = ({ side }: Money) => (side ? `their ${sideWord(side)} half` : 'a half')

export function moneyAnswer(money: Money, league: MoneyLeague, kind: MoneyKind, map = '') {
  const [mine, rest] = [money[kind], league[kind]]
  const beside = league.name ?? 'the league'
  if (money.maps < GREY_UNDER)
    return { lead: `Only ${unitCount(money.maps)} here: too few to compare.` }
  if (league.maps < GREY_UNDER)
    return { lead: `Only ${unitCount(league.maps)} of ${beside} here: too few to compare.` }
  const sub = `${unitCount(money.maps)}, ${money.rounds} rounds${leagueMaps(league)}`
  const gap = toHundred(mine.middle ?? 0) - toHundred(rest.middle ?? 0)
  const when = `In ${MIDDLE} of ${halfOf(money)}${map && ` on ${mapTitle(map)}`}`
  if (!rest.clear || !gap) return { lead: `${when} there is no clear gap to ${beside}.`, sub }
  const by = creditsText(Math.abs(gap))
  return {
    lead:
      kind === MoneyKind.gear
        ? `${when} their gear is worth ${by} credits ${gap < 0 ? 'less' : 'more'} than in ${beside}.`
        : `${when} they have ${by} ${gap < 0 ? 'fewer' : 'more'} credits left than ${beside}.`,
    sub,
  }
}
