import type { TipData } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips/tips'
import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import type { Go } from '@/lib/nav/go'
import { isSmall } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { type League, ShareBar } from './bars'
import { GoLink, GoPicture } from '@/components/shared/layout/go'
import { ShareStack } from './share'

export const ICON_SIZE = 40

export type IconShare = {
  key: string
  icon: ReactNode
  name?: string
  share: ShareValue
  league?: League
  tip: TipData
  link?: Go
}

type IconSharesProps = { items: IconShare[]; label: string; fill?: string }

export const IconShares = ({ items, label, fill }: IconSharesProps) => (
  <ul aria-label={label} className="flex flex-wrap gap-y-4">
    {items.map(({ key, icon, name, share, league, tip, link }) => (
      <li
        key={key}
        {...tipOn(tip)}
        tabIndex={link ? undefined : 0}
        className={cn(
          'relative -my-1 grid w-[4.5rem] content-start justify-items-center gap-1 rounded-sm py-1 focus-visible:outline-2 focus-visible:outline-ring',
          link && 'row-live',
          isSmall(share) && 'text-muted-foreground',
        )}
      >
        <GoPicture go={name ? undefined : link} whole label={key}>
          {icon}
        </GoPicture>
        <ShareBar share={share} league={league} fill={fill} sm className="my-1 w-16" />
        <ShareStack share={share} />
        {name && (
          <GoLink
            go={link}
            whole
            className="max-w-full px-0.5 text-center text-caption leading-4 break-words text-muted-foreground"
          >
            {name}
          </GoLink>
        )}
      </li>
    ))}
  </ul>
)
