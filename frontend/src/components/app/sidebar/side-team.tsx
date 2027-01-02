import { Link } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { Popover } from 'radix-ui'
import { type ReactNode, useState } from 'react'
import { grown } from '@/lib/app/grow'
import type { Go } from '@/lib/nav/go'
import { LyingSnow } from '@/components/app/winter/lying-snow'
import { cn } from '@/lib/utils'

const LONG_NAME = { big: 13, small: 16 }

type SideTeamProps = {
  go?: Go
  menu?: ReactNode
  label: string
  art: ReactNode
  name: string
  big?: boolean
  empty?: boolean
  rail: boolean
  children: ReactNode
}

type MenuProps = { look: string; menu: ReactNode; children: ReactNode }

function Menu({ look, menu, children }: MenuProps) {
  const [open, setOpen] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className={cn(look, 'cursor-pointer')}>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="right"
          align="start"
          sideOffset={12 * grown()}
          collisionPadding={12 * grown()}
          onClick={(e) => (e.target as Element).closest('a') && setOpen(false)}
          className="z-50 grid w-80 max-w-[calc(100vw-1.5rem)] gap-3 rounded-lg border border-border bg-popover p-3 shadow-3"
        >
          {menu}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export function SideTeam({
  go,
  menu,
  label,
  art,
  name,
  big,
  empty,
  rail,
  children,
}: SideTeamProps) {
  const long = name.length > (big ? LONG_NAME.big : LONG_NAME.small)
  const look = cn(
    'tap group flex w-full items-center gap-3 overflow-hidden rounded-lg bg-raised text-left shadow-(--shadow-float) ring-1 ring-transparent hover:ring-brand',
    'transition-[padding] duration-(--rail-dur) ease-(--rail-ease)',
    rail ? 'p-0' : big ? 'p-3' : 'px-3 py-2',
  )
  const inner = (
    <>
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
    </>
  )
  return (
    <div className="relative">
      {menu ? (
        <Menu look={look} menu={menu}>
          {inner}
        </Menu>
      ) : (
        <Link {...go} className={look}>
          {inner}
        </Link>
      )}
      {!rail && <LyingSnow place={big ? 'team' : 'opponent'} size="small" corner="right" boxed />}
    </div>
  )
}
