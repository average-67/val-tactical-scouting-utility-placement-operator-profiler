import type { Money, MoneyLeague } from '@/api/generated'
import { countText, GREY_UNDER } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { seriesCard } from '@/lib/stats/tip-cards'
import { capitalise, mapTitle, sideWord } from '@/lib/text/format'
import { toHundred, unitCount } from '@/lib/text/units'

export const MoneyKind = { gear: 'gear', left: 'left' } as const
export type MoneyKind = (typeof MoneyKind)[keyof typeof MoneyKind]

const MIDDLE = 'rounds 4 to 11'

const creditsText = (v: number) => countText(toHundred(v))

const leagueMaps = (league: MoneyLeague) =>
  `, ${league.name ?? 'the league'} ${unitCount(league.maps)}`

export const isThin = (money: Money, league: MoneyLeague, round: number) =>
  Math.min(money.maps_by_round[round], league.maps) < GREY_UNDER

export function gapAt(money: Money, league: MoneyLeague, kind: MoneyKind, round: number) {
  const [mine, rest] = [money[kind].by_round[round], league[kind].by_round[round]]
  return mine == null || rest == null ? null : toHundred(mine) - toHundred(rest)
}

export function moneyCaption(money: Money, league: MoneyLeague, kind: MoneyKind) {
  const [mine, rest] = [money[kind].middle, league[kind].middle]
  const team = `${capitalise(MIDDLE)}: ${mine == null ? 'not played' : creditsText(mine)}`
  return rest == null ? team : `${team}, ${league.name ?? 'the league'} ${creditsText(rest)}`
}

export function roundTip(
  money: Money,
  league: MoneyLeague,
  kind: MoneyKind,
  round: number,
): TipCard {
  const amounts = money[kind].by_round
  const theirs = league[kind].by_round.map((v) => (v === null ? null : toHundred(v)))
  const mine = amounts[round]
  const maps = money.maps_by_round[round]
  const title = `Round ${round + 1}`
  const sub = kind === MoneyKind.gear ? 'Gear value' : 'Credits left'
  const count = unitCount(league.maps)
  const rest = theirs[round]
  if (mine === null) {
    const beside =
      rest === null ? undefined : { who: league.name ?? undefined, value: creditsText(rest), count }
    return { title, sub, league: beside, foot: ['Not played'] }
  }
  const points = amounts.map((v, i) => ({
    name: `Round ${i + 1}`,
    value: v === null ? null : toHundred(v),
    text: v === null ? '' : creditsText(v),
  }))
  const card = seriesCard(title, points, round, {
    league: theirs,
    against: league.name ?? 'league',
    text: countText,
    sub,
    count: unitCount(maps),
    unit: 'maps',
  })
  return {
    ...card,
    league: card.league && { ...card.league, count },
    few: maps < GREY_UNDER,
  }
}

export const halfOf = ({ side }: Money) => (side ? `their ${sideWord(side)} half` : 'a half')

export function moneyAnswer(money: Money, league: MoneyLeague, kind: MoneyKind, map = '') {
  const [mine, rest] = [money[kind], league[kind]]
  const beside = league.name ?? 'the league'
  if (money.maps < GREY_UNDER)
    return { lead: `Only ${unitCount(money.maps)} here: too few to compare.` }
  if (league.maps < GREY_UNDER)
    return { lead: `Only ${unitCount(league.maps)} of ${beside} here: too few to compare.` }
  const sub = `${unitCount(money.maps)}, ${countText(money.rounds)} rounds${leagueMaps(league)}`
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
