import { Check, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Said = { who: string; name: string; art: ReactNode; right?: boolean }

/** A tick or a cross, said out loud too. */
export const Mark = ({ right }: { right: boolean }) => {
  const Icon = right ? Check : X
  return (
    <Icon
      aria-label={right ? 'right' : 'wrong'}
      className={cn('size-4 shrink-0', right ? 'text-positive' : 'text-negative')}
    />
  )
}

type OutcomeProps = {
  /** who took what */
  title: string
  taken: string
  said: Said[]
  /** what earlier series show for it */
  why?: string
  children?: ReactNode
}

/** What was taken, large; what each side had named; and what earlier series show for it. */
export const Outcome = ({ title, taken, said, why, children }: OutcomeProps) => (
  <div
    aria-live="polite"
    className="stage-in my-auto grid justify-items-center gap-5 py-4 text-center"
  >
    <p>
      <span className="block text-section text-muted-foreground">{title}</span>
      <strong className="block font-heading text-[calc(44px*var(--fs,1))] leading-12 font-bold tracking-heading text-balance">
        {taken}
      </strong>
    </p>
    <ul className="flex flex-wrap justify-center gap-3">
      {said.map(({ who, name, art, right }) => (
        <li
          key={who}
          className="flex items-center gap-3 rounded-lg border border-border bg-card/85 p-2 pr-4 text-left"
        >
          {art}
          <span>
            <span className="block text-label text-muted-foreground">{who}</span>
            <span className="flex items-center gap-1 font-semibold">
              {right !== undefined && <Mark right={right} />}
              {name}
            </span>
          </span>
        </li>
      ))}
    </ul>
    {why && <p className="max-w-[34rem] text-pretty">{why}</p>}
    {children}
  </div>
)
