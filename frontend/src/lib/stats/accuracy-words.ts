import { percentOf, type AccuracyRow, type HoldsStatus } from '@/lib/stats/shapes'

export const STATUS_WORDS: Record<HoldsStatus, string> = {
  holds_up: 'Tested',
  record_only: 'History only',
  too_few_games: 'Too few games',
}

export const statusOf = (row: AccuracyRow | undefined): HoldsStatus =>
  row?.result ?? 'too_few_games'

export const accuracyWords = (row: AccuracyRow, unit = 'maps') =>
  row.ours && row.guess
    ? `Tested on later games: right in ${row.ours.count} of ${row.ours.total} ${unit} (${percentOf(row.ours)}%), a plain guess in ${percentOf(row.guess)}%.`
    : ''
