import { ArrowRight } from 'lucide-react'
import type { WeaponTier } from '@/api/generated'
import { AgentIcon } from '@/components/shared/agent-icon'
import { GoPicture } from '@/components/shared/go'
import { useLinks } from '@/hooks/use-links'
import { weaponImage } from '@/lib/game/val-assets'
import { capitalise } from '@/lib/text/format'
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

type HolderChainProps = { agents: string[]; map?: string }

export function HolderChain({ agents, map }: HolderChainProps) {
  const links = useLinks()
  return (
    <ol aria-label="Holder order" className="mt-3 flex flex-wrap items-center gap-1.5">
      {agents.map((a, i) => (
        <li key={a} className="flex items-center gap-1.5">
          {i > 0 && <ArrowRight aria-hidden className="size-3.5 text-faint" />}
          <span className={i === 0 ? 'rounded-sm bg-accent-tint p-0.5' : 'p-0.5'}>
            <GoPicture go={links.agent(a, map)} label={capitalise(a)}>
              <AgentIcon name={capitalise(a)} size={24} />
            </GoPicture>
          </span>
        </li>
      ))}
    </ol>
  )
}
