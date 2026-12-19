import { cn } from '@/lib/utils'
import { TeamBadge } from './team-badge'

type TeamTagProps = {
  tag: string
  slug?: string
  name?: string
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

type TeamPairProps = {
  team?: { slug: string; tag: string; name: string }
  opponent?: { slug: string; tag: string; name: string }
}

export function TeamPair({ team, opponent }: TeamPairProps) {
  if (!team || !opponent) return null
  return (
    <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 font-medium">
      <TeamTag tag={team.tag} slug={team.slug} name={team.name} current />
      <span className="font-normal text-faint">against</span>
      <TeamTag tag={opponent.tag} slug={opponent.slug} name={opponent.name} />
    </p>
  )
}
