import { ArrowDown, ArrowUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { End } from './economy-data'

type EndLabelProps = { end?: End; children: ReactNode }

export function EndLabel({ end, children }: EndLabelProps) {
  const Arrow = end === 'best' ? ArrowUp : ArrowDown
  return (
    <span className={cn(end && 'font-medium')}>
      {children}
      {end && (
        <Arrow
          aria-hidden
          strokeWidth={3.5}
          className={cn(
            'ml-1 inline size-4 align-[-0.225em]',
            end === 'best' ? 'text-positive' : 'text-negative',
          )}
        />
      )}
    </span>
  )
}
