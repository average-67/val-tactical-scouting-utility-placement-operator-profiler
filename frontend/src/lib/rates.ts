import type { Rate, Unit } from '@/api/generated'

export const rate = (x: number, n: number, unit: Unit): Rate => ({ x, n, unit, hidden: false, low: null, high: null, thin: n < 8 })
