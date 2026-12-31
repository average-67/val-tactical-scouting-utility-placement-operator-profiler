import type { ReactNode } from 'react'
import {
  AccuracyKind,
  type Flag,
  type Habit,
  HabitKey,
  type Share as ShareValue,
  Side,
} from '@/api/generated'
import { type Picture, pictured } from '@/components/shared/cards/call-cards'
import { Glyph, MarkArt } from '@/components/shared/pictures/glyph'
import { GunArt } from '@/components/shared/pictures/icons'
import { TONE_FILL } from '@/components/shared/cards/stat'
import type { GlyphName } from '@/lib/game/glyphs'
import { splash, still } from '@/lib/game/head-art'
import { TONE } from '@/lib/game/tones'
import { AGENTS, MAPS, portrait } from '@/lib/game/val-assets'
import { isSmall, live, numberOf, percentOf, percentText } from '@/lib/stats/shapes'
import { sampleOf } from '@/lib/stats/tip-cards'
import { agentKey } from '@/lib/text/format'
import { cn } from '@/lib/utils'

export const numbers = (share: ShareValue, unit: string, league?: ShareValue | null) => ({
  share,
  ...numberOf(share, unit),
  ...(live(league) && {
    league: `league ${percentText(league)}`,
    leagueCount: sampleOf(league, unit.replace(/ with .+/, '')),
    versus: isSmall(share)
      ? undefined
      : { own: percentOf(share), league: percentOf(league), percent: true },
  }),
})

const onSide = (side: Side | null, art: ReactNode) => ({
  ground: (
    <span
      className={cn(
        'absolute inset-0 in-data-[theme=dark]:brightness-75',
        side === Side.attacker
          ? 'bg-side-1 in-data-[theme=light]:bg-chart-3'
          : 'bg-side-2 in-data-[theme=light]:bg-chart-4',
      )}
    />
  ),
  art,
})

export const gunArt = (side: Side | null, name: string) =>
  onSide(
    side,
    <GunArt gun={name} className="absolute inset-y-0 left-[10%] my-auto w-4/5 [--turn:-12deg]" />,
  )

const agentArt = (agent: string, map?: string): Picture => {
  const picture = pictured(
    portrait(agent),
    'turn lean -top-4 left-[54%] h-[250%] -translate-x-1/2 [--by:4deg] [--turn:-5deg] @3xs:-top-7',
    'scale-300 brightness-200 saturate-150',
  )
  if (!map || !MAPS.has(map)) return picture
  return {
    ...picture,
    ground: (
      <img
        src={splash(map)}
        alt=""
        className="absolute inset-x-0 top-0 h-42 w-full scale-105 object-cover blur-[2px] brightness-60"
      />
    ),
  }
}

export function flagArt({ kind, subject, side }: Flag, map?: string): Picture {
  if (kind === AccuracyKind.operator_hold) return gunArt(side, 'operator')
  const name = subject ?? ''
  if (AGENTS.has(agentKey(name))) return agentArt(name, map)
  return MAPS.has(name) ? pictured(still(name)) : {}
}

const MARKS: Partial<Record<HabitKey, GlyphName>> = {
  pace: 'crosshair',
  trade: 'skull',
  operator_gun_buys: 'scope',
  post_plant: 'spike',
  spacing: 'pin',
  pistol: 'crosshair',
  utility_5: 'smoke',
  light_buy: 'credits',
  comp: 'shield',
}

export const markOf = (key?: HabitKey) => (key && MARKS[key]) ?? 'pin'

export const toneOf = (key?: HabitKey) => (key === HabitKey.pace ? 'green' : TONE[markOf(key)])

export const habitFill = (key?: HabitKey) => TONE_FILL[toneOf(key)]

export const habitArt = ({ key, side }: Habit) =>
  key === HabitKey.pace
    ? gunArt(side, side === Side.attacker ? 'vandal' : 'phantom')
    : onSide(
        side,
        <Glyph
          name={markOf(key)}
          className="absolute inset-0 m-auto size-36 text-white/85 drop-shadow-[6px_6px_0_rgb(0_0_0/0.35)]"
        />,
      )

export const habitPicture = (h: Habit, size?: string) =>
  h.key === HabitKey.pace ? habitArt(h).art : <MarkArt name={markOf(h.key)} size={size} />
