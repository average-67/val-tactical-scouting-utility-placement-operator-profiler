import type { Share } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

const BOX = 'mx-auto grid h-7 w-11 place-items-center rounded-xs bg-track'

type CountTileProps = { share?: Share; what?: string; colour?: string }

export function CountTile({ share, what = '', colour }: CountTileProps) {
  if (!share) return <span className={BOX} />
  return (
    <Tip tip={tip(what, gamesLine(share, 'rounds'))}>
      <span
        tabIndex={0}
        className={cn(
          BOX,
          'text-section font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-ring',
        )}
        style={share.count > 0 ? { background: colour } : undefined}
      >
        {share.count > 0 ? share.count : <span className="sr-only">0</span>}
      </span>
    </Tip>
  )
}
