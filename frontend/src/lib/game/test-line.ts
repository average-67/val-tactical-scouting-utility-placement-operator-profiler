import { percentOf, type AccuracyRow } from '@/lib/stats/shapes'

export const testLine = (
  row: Partial<Pick<AccuracyRow, 'ours' | 'guess'>>,
  unit: string = 'maps',
) =>
  row.ours && row.guess
    ? `Tested on later games: right in ${row.ours.count} of ${row.ours.total} ${unit} (${percentOf(row.ours)}%), a plain guess in ${percentOf(row.guess)}%.`
    : ''
