import { CirclePlay } from 'lucide-react'
import { tipOn } from '@/lib/app/tips/tips'

export const ReplayMark = () => (
  <span {...tipOn('Has a replay')} className="relative z-2 inline-flex shrink-0">
    <CirclePlay aria-hidden className="size-4 text-muted-foreground" />
    <span className="sr-only">Has a replay</span>
  </span>
)
