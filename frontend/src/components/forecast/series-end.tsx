import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import type { Go } from '@/lib/nav/go'

type SeriesEndProps = {
  to: Go
  plan: string
  match: Go
  called: boolean
  again: () => void
  children: ReactNode
}

export const SeriesEnd = ({ to, plan, match, called, again, children }: SeriesEndProps) => (
  <>
    <div className="grow">{children}</div>
    <div className="flex flex-wrap items-center gap-2">
      <Link {...to} className={buttonVariants({ size: 'touch' })}>
        {plan}
      </Link>
      <Button size="touch" variant="outline" onClick={again}>
        {called ? 'Call it again' : 'Call it yourself'}
      </Button>
      <Link {...match} className={buttonVariants({ variant: 'outline', size: 'touch' })}>
        See the whole match
      </Link>
    </div>
  </>
)
