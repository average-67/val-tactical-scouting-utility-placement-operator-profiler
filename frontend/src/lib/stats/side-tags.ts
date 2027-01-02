import { rankOf, type Share, solid } from './shapes'

type Played = { won: Share; open_picked?: Share | null }

const PLACES = ['Second choice', 'Third choice']

const leads = (share: Share | null | undefined, others: (Share | null | undefined)[]) =>
  solid(share) && others.every((other) => !solid(other) || rankOf(other) < rankOf(share))

export function sideTag(one: Played, all: Played[], place: number) {
  const others = all.filter((other) => other !== one)
  if (
    leads(
      one.won,
      others.map((o) => o.won),
    )
  )
    return 'Wins most on it'
  if (
    leads(
      one.open_picked,
      others.map((o) => o.open_picked),
    )
  )
    return 'Most taken when open'
  return PLACES[place]
}
