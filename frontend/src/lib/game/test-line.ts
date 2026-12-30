import { percentText, shareText, type AccuracyRow } from '@/lib/stats/shapes'

export const testUnit = (_row: unknown, unit: string = 'maps') => unit

export const testLine = (row: Partial<Pick<AccuracyRow, 'ours' | 'guess'>>, unit?: string) =>
  row.ours && row.guess
    ? `On later games right in ${shareText(row.ours, testUnit(row, unit))}, a plain guess in ${percentText(row.guess)}.`
    : ''
