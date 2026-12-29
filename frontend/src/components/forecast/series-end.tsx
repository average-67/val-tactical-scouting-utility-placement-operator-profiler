import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import type { Go } from '@/lib/nav/go'
import { type PageName, teamTarget } from '@/lib/nav/nav'

type SeriesEndProps = {
  team: string
  /** where to plan with what you saw */
  page: PageName
  plan: string
  vs?: string
  /** the page of this match */
  match: Go
  called: boolean
  again: () => void
  children: ReactNode
}

/** After the last step: the whole series at once, then where to use it. */
export const SeriesEnd = ({
  team,
  page,
  plan,
  vs,
  match,
  called,
  again,
  children,
}: SeriesEndProps) => (
  <>
    <div className="grow">{children}</div>
    <div className="flex flex-wrap items-center gap-2">
      <Link {...teamTarget(team, page, { vs })} className={buttonVariants({ size: 'touch' })}>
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
