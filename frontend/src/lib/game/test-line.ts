import { percentOf, shareText, type AccuracyRow } from '@/lib/stats/shapes'

export const testLine = (
  row: Partial<Pick<AccuracyRow, 'ours' | 'guess'>>,
  unit: string = 'maps',
) =>
  row.ours && row.guess
    ? `Tested on later games: right in ${shareText(row.ours, unit)}, a plain guess in ${percentOf(row.guess)}%.`
    : ''
