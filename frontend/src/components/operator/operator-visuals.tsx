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

// One catalog weapon stands for its tier; decorative, the row's label names the tier.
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

// The maps this agent played, as a popover on the agent's name.
export function AgentMaps({ agent }: { agent: string }) {
  const load = useHistoryGames({ agent })
  return (
    <GamesPopover load={load} title={`Maps played on ${capitalise(agent)}`}>
      {capitalise(agent)}
    </GamesPopover>
  )
}

// The maps played on this map name, as a popover on the map's name.
export function MapMaps({ map }: { map: string }) {
  const load = useHistoryGames({ map })
  return (
    <GamesPopover load={load} title={`Maps on ${mapTitle(map)}`}>
      {mapTitle(map)}
    </GamesPopover>
  )
}

// Maps behind a count, opened from the count itself.
export function AgentMapsCount({ agent, children }: { agent: string; children: ReactNode }) {
  const load = useHistoryGames({ agent })
  return (
    <GamesPopover load={load} title={`Maps played on ${capitalise(agent)}`}>
      {children}
    </GamesPopover>
  )
}

// Agents in the order the league's holder list ranks them, joined by arrows; the first holds it most.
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
