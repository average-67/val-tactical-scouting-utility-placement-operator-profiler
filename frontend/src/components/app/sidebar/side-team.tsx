import { Link } from '@tanstack/react-router'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Go } from '@/lib/nav/go'
import { LyingSnow } from '@/components/app/winter/lying-snow'
import { cn } from '@/lib/utils'

const LONG_NAME = { big: 13, small: 16 }

type SideTeamProps = {
  go: Go
  label: string
  art: ReactNode
  name: string
  big?: boolean
  empty?: boolean
  rail: boolean
  children: ReactNode
}

export function SideTeam({ go, label, art, name, big, empty, rail, children }: SideTeamProps) {
  const long = name.length > (big ? LONG_NAME.big : LONG_NAME.small)
  return (
    <div className="relative">
      <Link
        {...go}
        className={cn(
          'tap group flex w-full items-center gap-3 overflow-hidden rounded-lg bg-raised text-left shadow-(--shadow-float) ring-1 ring-transparent hover:ring-brand',
          'transition-[padding] duration-(--rail-dur) ease-(--rail-ease)',
          rail ? 'p-0' : big ? 'p-3' : 'px-3 py-2',
        )}
      >
        <span className="sr-only">{label} </span>
        {art}
        <span className="rail-fade min-w-0 flex-1 whitespace-nowrap">
          <span
            className={cn(
              'font-semibold group-hover:text-(--accent-text)',
              big && 'text-section',
              empty && 'font-medium text-muted-foreground',
              long ? 'line-clamp-2 whitespace-normal' : 'block truncate',
            )}
          >
            {name}
          </span>
          {children}
        </span>
        {!empty && (
          <span className="rail-fade shrink-0">
            <X
              aria-hidden
              className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100"
            />
          </span>
        )}
      </Link>
      {!rail && <LyingSnow place={big ? 'team' : 'opponent'} size="small" corner="right" boxed />}
    </div>
  )
}
