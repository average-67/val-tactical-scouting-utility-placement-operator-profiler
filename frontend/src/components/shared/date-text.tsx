import { Tip } from '@/components/shared/hint'
import { dateTip, shortDate } from '@/lib/text/history-text'

export const DateText = ({ date }: { date: string }) => (
  <Tip tip={dateTip(date)}>
    <time dateTime={date} aria-label={dateTip(date)}>
      {shortDate(date)}
    </time>
  </Tip>
)
