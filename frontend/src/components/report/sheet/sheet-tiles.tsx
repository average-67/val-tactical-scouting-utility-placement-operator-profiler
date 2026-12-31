import { type ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import type { Tone } from '@/lib/game/tones'
import type { Go } from '@/lib/nav/go'
import type { SlotKind } from '@/lib/report/report-store'
import { isFaded, percentText, xOfN } from '@/lib/stats/shapes'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { Ed, KeptTile, SheetTitle, TileList } from '@/components/report/editor/kept'

type RateProps = { share: ShareValue; unit: string; value?: string }

export function Rate({ share, unit, value }: RateProps) {
  const { count, total } = share
  const big = value ?? percentText(share)
  return (
    <span className="rp-val">
      <b>{big}</b>
      <span>{value && count === total ? unitCount(total, unit) : xOfN(share, unit)}</span>
      {!value && (
        <span className="rp-bar" aria-hidden>
          <i
            className={cn(isFaded(share) && 'opacity-few')}
            style={{ width: `${(100 * count) / total}%` }}
          />
        </span>
      )}
    </span>
  )
}

export type TileLook = {
  art?: ReactNode
  icon?: ReactNode
  tone?: Tone
  ban?: boolean
  label?: string
  name: string
  sub?: ReactNode
  value?: string
  rate?: ShareValue
  unit?: string
  drag?: { name: string; kind?: SlotKind }
  link?: Go
}

export function Tile({
  k,
  art,
  icon,
  tone,
  ban,
  label,
  name,
  sub,
  value,
  rate,
  unit = 'rounds',
  drag,
  link,
}: TileLook & { k: string }) {
  return (
    <KeptTile
      k={k}
      label={name}
      drag={drag}
      rate={rate}
      unit={unit}
      tone={tone}
      className={cn('rp-tile', art && 'rp-art', ban && 'rp-ban')}
    >
      {art && <span className="rp-pic">{art}</span>}
      {label && <Ed k={`${k}:label`} text={label} className="rp-lab" />}
      {icon && <span className="rp-ico">{icon}</span>}
      <Ed k={`${k}:name`} text={name} as="strong" go={link} className="rp-name" />
      {typeof sub === 'string' ? (
        <Ed k={`${k}:sub`} text={sub} className="rp-note" />
      ) : (
        sub && <span className="rp-note">{sub}</span>
      )}
      {rate && <Rate share={rate} unit={unit} value={value} />}
    </KeptTile>
  )
}

type TilesProps = { children: ReactNode }

export function Tiles({ children }: TilesProps) {
  return (
    <ul className="rp-grid">
      <TileList>{children}</TileList>
    </ul>
  )
}

export type Tendency = TileLook & { k?: string; label: string; rate: ShareValue }

type TendenciesProps = { items: Tendency[] }

export function Tendencies({ items }: TendenciesProps) {
  const shown = items.slice(0, 5)
  return (
    <div className="rp-block rp-tall">
      <SheetTitle text="Main calls" />
      {items.length === 0 ? (
        <Ed k="none" text="No habit stands out." as="p" className="mt-3 text-muted-foreground" />
      ) : (
        <Tiles>
          {shown.map((t) => (
            <Tile {...t} key={t.k ?? t.label + t.name} k={t.k ?? t.label + t.name} />
          ))}
        </Tiles>
      )}
    </div>
  )
}
