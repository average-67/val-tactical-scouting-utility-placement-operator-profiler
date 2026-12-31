import type { ReactNode } from 'react'
import { Hint } from '@/components/shared/tips/hint'
import { Gun } from '@/components/shared/pictures/icons'

type BuyCardProps = { title: string; gun: string; tip: string; children: ReactNode }

export const BuyCard = ({ title, gun, tip, children }: BuyCardProps) => (
  <section aria-label={title} className="turns rounded-md bg-raised p-3">
    <div className="mb-3 flex h-10 items-start justify-between gap-2">
      <h3 className="text-section font-semibold">
        <Hint tip={tip}>{title}</Hint>
      </h3>
      <span aria-hidden className="opacity-60">
        <Gun weapon={gun} name={title} width={96} />
      </span>
    </div>
    {children}
  </section>
)
