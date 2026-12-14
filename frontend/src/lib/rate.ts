import type { Rate, Unit } from '@/api/generated'

export const percent = (rate: Rate) => Math.round((100 * rate.x) / rate.n)

/** A rate that may carry a verdict: published, with enough chances (the API marks n < 8 as thin). */
export const solid = (rate: Rate | null | undefined): rate is Rate =>
  !!rate && !rate.hidden && rate.n > 0 && !rate.thin

export const live = (rate: Pick<Rate, 'hidden' | 'n'>) => !rate.hidden && rate.n > 0

export const makeRate = (x: number, n: number, unit: Unit): Rate => ({ x, n, unit, hidden: false, low: null, high: null, thin: n < 8 })

export const percentText = (rate: Rate) => (rate.hidden || rate.n === 0 ? '–' : `${percent(rate)}%`)
