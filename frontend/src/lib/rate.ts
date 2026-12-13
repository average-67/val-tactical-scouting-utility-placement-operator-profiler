import type { Rate } from '@/api/generated'

export const percent = (rate: Rate) => Math.round((100 * rate.x) / rate.n)

/** A rate that may carry a verdict: published, with enough chances (the API marks n < 8 as thin). */
export const solid = (rate: Rate | null | undefined): rate is Rate =>
  !!rate && !rate.hidden && rate.n > 0 && !rate.thin

/** A team-level number worth a headline: published, 10+ chances and at least 30%. Below it a finding may hold league-wide but not say much about this team. */
export const confident = (rate: Rate | null | undefined): rate is Rate => solid(rate) && rate.n >= 10 && rate.x / rate.n >= 0.3
