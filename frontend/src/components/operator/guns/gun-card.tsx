import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { Gun } from '@/components/shared/pictures/icons'
import { PlayerName } from '@/components/shared/layout/names'
import type { GunUse } from '@/components/operator/fights-data'
import { GUNS } from '@/lib/game/weapons/guns'
import { countText } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'

type GunCardProps = { gun: string; by?: GunUse['by']; map?: string }

export function GunCard({ gun, by, map }: GunCardProps) {
  const facts = GUNS[gun]
  if (!facts) return null
  return (
    <div className="turns mt-4 flex flex-wrap items-center gap-x-8 gap-y-3 border-y border-border py-4">
      <Gun weapon={gun} width={160} />
      {by && (
        <span className="flex items-center gap-2.5 text-label sm:order-last sm:ml-auto">
          <AgentIcon name={capitalise(by.agent)} player={by.player} size={40} />
          <span className="grid">
            <PlayerName name={by.player} map={map} />
            <span className="text-caption text-muted-foreground">most kills</span>
          </span>
        </span>
      )}
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="font-label text-section font-semibold">{capitalise(gun)}</span>
          <span className="text-muted-foreground">
            {facts.price ? `${countText(facts.price)} credits` : 'free'}
          </span>
        </p>
        <p className="text-label text-muted-foreground">
          {facts.rounds} rounds, {facts.rate} shots a second, goes through {facts.walls} walls
          {facts.zoom && facts.zoom >= 2 ? `, ${facts.zoom}x scope` : ''}
        </p>
      </div>
    </div>
  )
}
