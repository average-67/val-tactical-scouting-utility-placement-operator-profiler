import { CirclePlay } from 'lucide-react'
import { tipOn } from '@/lib/app/tips/tips'
import { cn } from '@/lib/utils'

export const ReplayMark = ({ labelled }: { labelled?: boolean }) => (
  <span
    {...tipOn(labelled ? undefined : 'Has a replay')}
    className={cn(
      'relative z-2 inline-flex shrink-0 items-center gap-1',
      labelled &&
        '@max-[6rem]:sr-only rounded-sm bg-accent-tint px-1.5 font-medium text-(--accent-text)',
    )}
  >
    <CirclePlay aria-hidden className="size-4" />
    <span className={labelled ? '@max-[9.5rem]:sr-only' : 'sr-only'}>
      {labelled ? 'Replay' : 'Has a replay'}
    </span>
  </span>
)
