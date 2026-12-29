import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { isSmall } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { type League, ShareBar } from './bars'
import { ShareStack } from './share'

export const ICON_SIZE = 40

export type IconShare = {
  key: string
  icon: ReactNode
  name?: string
  share: ShareValue
  league?: League
  tip: string
}

type IconSharesProps = { items: IconShare[]; label: string; fill?: string; picks?: boolean }

export const IconShares = ({ items, label, fill, picks }: IconSharesProps) => (
  <ul aria-label={label} className="flex flex-wrap gap-y-4">
    {items.map(({ key, icon, name, share, league, tip }) => (
      <li
        key={key}
        data-tip={tip}
        tabIndex={picks ? undefined : 0}
        className={cn(
          'row-live -my-1 grid w-[4.5rem] content-start justify-items-center gap-1 rounded-sm py-1 focus-visible:outline-2 focus-visible:outline-ring',
          isSmall(share) && 'text-muted-foreground',
        )}
      >
        {icon}
        <ShareBar share={share} league={league} fill={fill} sm className="my-1 w-16" />
        <ShareStack share={share} />
        {name && (
          <span className="max-w-full truncate px-0.5 text-caption text-muted-foreground">
            {name}
          </span>
        )}
      </li>
    ))}
  </ul>
)
