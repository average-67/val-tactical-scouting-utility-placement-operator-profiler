// Prop shapes of the number primitives; the contract types replace them when pages switch (FE1).
export type Share = { count: number; total: number }

export type AccuracyRow = { kind: string; ours: Share; guess: Share; better: boolean }

export type HoldsStatus = 'holds_up' | 'record_only' | 'too_few_games'

// One threshold for every grey-out: a total under it shows plain grey text, nothing else.
export const GREY_UNDER = 8

export const isSmall = (s: Share) => s.total < GREY_UNDER

export const percentOf = (s: Share) => Math.round((100 * s.count) / s.total)

// "12 of 20 rounds"; null when there is no sample.
export const shareText = (s: Share, unit: string) =>
  s.total > 0 ? `${s.count} of ${s.total} ${unit}` : null
