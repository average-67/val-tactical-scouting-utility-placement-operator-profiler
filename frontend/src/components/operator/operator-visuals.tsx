import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import type { WeaponTier } from '@/api/generated'
import { GamesPopover } from '@/components/shared/games-popover'
import { AgentIcon } from '@/components/shared/agent-icon'
import { useHistoryGames } from '@/hooks/use-history-games'
import { weaponImage } from '@/lib/game/val-assets'
import { mapTitle, capitalise } from '@/lib/text/format'
import { TIER_WEAPON } from './operator-data'

type TierImageProps = { tier: WeaponTier; width?: number; height?: number }

export function TierImage({ tier, width = 44, height = 20 }: TierImageProps) {
  const m = `url("${weaponImage(TIER_WEAPON[tier])}")`
  return (
    <span
      aria-hidden
      className="inline-block shrink-0 bg-foreground"
      style={{
        width,
        height,
        maskImage: m,
        WebkitMaskImage: m,
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
      }}
    />
  )
}

export function AgentMaps({ agent }: { agent: string }) {
  const load = useHistoryGames({ agent })
  return (
    <GamesPopover load={load} title={`Maps played on ${capitalise(agent)}`}>
      {capitalise(agent)}
    </GamesPopover>
  )
}

export function MapMaps({ map }: { map: string }) {
  const load = useHistoryGames({ map })
  return (
    <GamesPopover load={load} title={`Maps on ${mapTitle(map)}`}>
      {mapTitle(map)}
    </GamesPopover>
  )
}

export function AgentMapsCount({ agent, children }: { agent: string; children: ReactNode }) {
  const load = useHistoryGames({ agent })
  return (
    <GamesPopover load={load} title={`Maps played on ${capitalise(agent)}`}>
      {children}
    </GamesPopover>
  )
}

export function HolderChain({ agents }: { agents: string[] }) {
  return (
    <ol aria-label="Holder order" className="mt-3 flex flex-wrap items-center gap-1.5">
      {agents.map((a, i) => (
        <li key={a} className="flex items-center gap-1.5">
          {i > 0 && <ArrowRight aria-hidden className="size-3.5 text-faint" />}
          <span className={i === 0 ? 'rounded-sm bg-accent-tint p-0.5' : 'p-0.5'}>
            <AgentIcon name={capitalise(a)} size={24} />
          </span>
        </li>
      ))}
    </ol>
  )
}
