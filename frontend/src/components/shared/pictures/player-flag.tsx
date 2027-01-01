import type { ReactNode } from 'react'
import { Tip } from '@/components/shared/tips/hint'
import { countryName, flagOf } from '@/lib/game/flags'
import { useCountry } from '@/hooks/address/use-place'
import { cn } from '@/lib/utils'

type PlayerFlagProps = {
  handle?: string | null
  className?: string
}

export function PlayerFlag({ handle, className }: PlayerFlagProps) {
  const code = useCountry(handle)
  return code ? (
    <Flag src={flagOf(code)} name={countryName(code)} className={cn('mr-1.5', className)} />
  ) : null
}

export const PlayerLabel = ({ name }: { name: string }) => (
  <>
    <PlayerFlag handle={name} />
    {name}
  </>
)

type FlagProps = {
  src: string
  name?: string
  className?: string
}

export function Flag({ src, name = '', className }: FlagProps) {
  return (
    <Tip tip={name ? { title: name, quiet: true } : undefined}>
      <img
        src={src}
        alt={name}
        onError={(e) => {
          e.currentTarget.hidden = true
        }}
        width={16}
        height={12}
        className={cn(
          'inline-block h-3 w-4 max-w-none rounded-[2px] object-cover align-baseline',
          className,
        )}
      />
    </Tip>
  )
}

export const FLAGGED = 'relative block shrink-0 [container-type:size]'
export const CORNER_FLAG =
  'absolute -top-0.5 -right-1 m-0 @max-[31px]:h-[9px] @max-[31px]:w-3 @max-[23px]:hidden @min-[56px]:h-[15px] @min-[56px]:w-5'

export const HEAD_FLAG = 'mr-0 h-6 w-8 shrink-0 rounded-xs'

type FlaggedProps = { player?: string; size?: number; children: ReactNode }

export const Flagged = ({ player, size, children }: FlaggedProps) =>
  player ? (
    <span className={FLAGGED} style={{ width: size, height: size }}>
      {children}
      <PlayerFlag handle={player} className={CORNER_FLAG} />
    </span>
  ) : (
    children
  )
