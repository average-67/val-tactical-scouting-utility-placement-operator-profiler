import { cn } from '@/lib/utils'

/** A team shown compactly: its short tag in a small neutral badge (never a logo, never a team colour), the full name beside it when given. The scouted team gets the accent outline. */
export function TeamTag({ tag, name, current, className }: { tag: string; name?: string; current?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2 align-middle', className)}>
      <span
        aria-hidden={name ? true : undefined}
        className={cn('inline-grid h-6 min-w-9 shrink-0 place-items-center rounded-sm border px-1.5 text-[length:var(--text-caption)] leading-4 font-semibold tracking-normal', current ? 'border-brand text-foreground' : 'border-line-strong text-muted-foreground')}
      >
        {tag}
      </span>
      {name && <span className="min-w-0 truncate">{name}</span>}
    </span>
  )
}

/** Two teams side by side for Head to head: the scouted team, then the team it meets. */
export function TeamPair({ team, opponent }: { team?: { tag: string; name: string }; opponent?: { tag: string; name: string } }) {
  if (!team || !opponent) return null
  return (
    <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 font-medium">
      <TeamTag tag={team.tag} name={team.name} current />
      <span className="font-normal text-faint">against</span>
      <TeamTag tag={opponent.tag} name={opponent.name} />
    </p>
  )
}
