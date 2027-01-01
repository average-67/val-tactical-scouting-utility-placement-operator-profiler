import { Tip } from '@/components/shared/tips/hint'
import { dateTip, shortDate } from '@/lib/text/history-text'

type DateTextProps = { date: string; news?: string }

export const DateText = ({ date, news }: DateTextProps) => {
  const full = [dateTip(date), news].filter(Boolean).join(', ')
  return (
    <Tip tip={news}>
      <time dateTime={date} aria-label={full}>
        {shortDate(date)}
      </time>
    </Tip>
  )
}
