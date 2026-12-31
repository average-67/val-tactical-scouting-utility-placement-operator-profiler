import { type OneRoundOut, Side, SpikeAct, type StepWho } from '@/api/generated'
import type { GlyphName } from '@/lib/game/glyphs'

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

export type RoundEvent = { key: string; t: number; who: StepWho; mark: GlyphName; text: string }

export const eventsOf = (one: Pick<OneRoundOut, 'kills' | 'spike'>): RoundEvent[] =>
  [
    ...one.kills.map((k, i) => ({
      key: `kill${i}`,
      t: k.t,
      who: k.who,
      mark: 'skull' as GlyphName,
      text: `${k.killer} killed ${k.victim}`,
    })),
    ...one.spike.map((x, i) => ({
      key: `spike${i}`,
      t: x.t,
      who: x.who,
      mark: (x.act === 'planted' ? 'spike' : 'scissors') as GlyphName,
      text: `${x.name ?? 'Somebody'} ${SPIKE_WORD[x.act]} the spike`,
    })),
  ].sort((a, b) => a.t - b.t)
