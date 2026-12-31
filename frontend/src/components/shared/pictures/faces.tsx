import { portrait } from '@/lib/game/val-assets'
import { cn } from '@/lib/utils'
import type { HeroProps } from '@/components/shared/cards/hero'
import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import { PlayerName } from '@/components/shared/layout/names'

export type Face = { player: string; of: string; agent: string; number: string }

export const facing = (faces: Face[]): Pick<HeroProps, 'art' | 'figure' | 'labels'> => ({
  figure: faces.length === 1 ? portrait(faces[0].agent) : undefined,
  art:
    faces.length > 1 &&
    faces.map(({ of, agent }, right) => (
      <img
        key={of}
        src={portrait(agent)}
        alt=""
        className={cn(
          'absolute bottom-0 h-[96%] max-h-[26rem] max-w-none -translate-x-1/2',
          right ? 'left-[79%] -scale-x-100' : 'left-[39%]',
        )}
      />
    )),
  labels: faces.map(({ player, of, number }) => (
    <>
      <PlayerFlag handle={player} />
      <PlayerName name={player} of={of} /> <span className="text-muted-foreground">{number}</span>
    </>
  )),
})
