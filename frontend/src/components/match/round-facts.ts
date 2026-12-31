import { type OneRoundOut, Side, SpikeAct, type StepWho } from '@/api/generated'
import { capitalise } from '@/lib/text/format'

export const sidesOf = ({ side }: Pick<OneRoundOut, 'side'>): Record<StepWho, Side> => ({
  team: side,
  opponent: side === Side.attacker ? Side.defender : Side.attacker,
})

export const deathOf = (one: Pick<OneRoundOut, 'kills'>, who: StepWho, name: string) =>
  one.kills.find((k) => k.who !== who && k.victim === name)?.t

export const aliveAt = (one: Pick<OneRoundOut, 'kills' | 'paths'>, who: StepWho, t: number) =>
  one.paths.filter((p) => p.who === who && (deathOf(one, who, p.name) ?? Infinity) > t).length

export const SPIKE_WORD: Record<SpikeAct, string> = {
  [SpikeAct.planted]: 'planted',
  [SpikeAct.defuse_started]: 'began to defuse',
  [SpikeAct.defused]: 'defused',
}

export const killText = ({ killer, victim, weapon, ability }: OneRoundOut['kills'][number]) =>
  `${killer} killed ${victim}${weapon || ability ? ` with ${capitalise(weapon ?? ability!)}` : ''}`

export const spikeText = ({ name, act }: OneRoundOut['spike'][number]) =>
  `${name ?? 'Somebody'} ${SPIKE_WORD[act]} the spike`

type Who = { who: StepWho; name: string }

export function playerAt(one: Pick<OneRoundOut, 'kills'>, { who, name }: Who, t: number) {
  const past = one.kills.filter((k) => k.t <= t)
  return {
    kills: past.filter((k) => k.who === who && k.killer === name).length,
    deaths: past.filter((k) => k.who !== who && k.victim === name).length,
    assists: past.filter((k) => k.who === who && k.assists.includes(name)).length,
  }
}
