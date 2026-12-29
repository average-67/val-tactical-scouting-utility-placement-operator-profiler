import { percentText, shareText, type AccuracyRow } from '@/lib/stats/shapes'

export const testLine = (
  row: Partial<Pick<AccuracyRow, 'ours' | 'guess'>>,
  unit: string = 'maps',
) =>
  row.ours && row.guess
    ? `On later games right in ${shareText(row.ours, unit)}, a plain guess in ${percentText(row.guess)}.`
    : ''
