import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { TeamBadge } from './team-badge'

type TeamTagProps = {
  tag: string
  slug?: string
  name?: ReactNode
  current?: boolean
  className?: string
}

export function TeamTag({ tag, slug, name, current, className }: TeamTagProps) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2 align-middle', className)}>
      {slug ? (
        <>
          <TeamBadge slug={slug} tag={tag} className="size-7" />
          {!name && <span className="sr-only">{tag}</span>}
        </>
      ) : (
        <span
          aria-hidden={name ? true : undefined}
          className={cn(
            'inline-grid h-6 min-w-9 shrink-0 place-items-center rounded-sm border px-1.5 text-[length:var(--text-caption)] leading-4 font-semibold tracking-normal',
            current ? 'border-brand text-foreground' : 'border-line-strong text-muted-foreground',
          )}
        >
          {tag}
        </span>
      )}
      {name && <span className="min-w-0 truncate">{name}</span>}
    </span>
  )
}
