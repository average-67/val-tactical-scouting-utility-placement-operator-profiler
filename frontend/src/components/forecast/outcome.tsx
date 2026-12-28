import { Check, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Said = { who: string; name: string; art: ReactNode; right?: boolean }

/** What each side named for a step, beside what was taken. */
export function Outcome({ said, children }: { said: Said[]; children?: ReactNode }) {
  return (
    <div aria-live="polite" className="my-auto grid justify-items-center gap-5 py-6">
      <ul className="flex flex-wrap justify-center gap-x-10 gap-y-4">
        {said.map(({ who, name, art, right }) => {
          const Mark = right ? Check : X
          return (
            <li key={who} className="grid justify-items-center gap-1.5 text-center">
              <span className="text-label text-muted-foreground">{who}</span>
              {art}
              <span className="flex items-center gap-1 font-semibold">
                {right !== undefined && (
                  <Mark
                    aria-label={right ? 'right' : 'wrong'}
                    className={cn('size-4', right ? 'text-positive' : 'text-negative')}
                  />
                )}
                {name}
              </span>
            </li>
          )
        })}
      </ul>
      {children}
    </div>
  )
}
