import { type ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import type { Tone } from '@/lib/game/tones'
import type { Go } from '@/lib/nav/go'
import type { SlotKind } from '@/lib/report/report-store'
import { isFaded, percentText, xOfN } from '@/lib/stats/shapes'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { Ed, KeptTile, TileList } from '@/components/report/editor/kept'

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
            className={isFaded(share) ? 'opacity-few' : undefined}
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
  children,
}: TileLook & { k: string; children?: ReactNode }) {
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
      {children}
    </KeptTile>
  )
}

type PlusProps = {
  icon?: ReactNode
  note?: string
  text: string
  share?: ShareValue
  unit?: string
}

export const Plus = ({ icon, note, text, share, unit }: PlusProps) => (
  <span className="rp-plus">
    {icon}
    <span>
      {note && <small>{note}</small>}
      {text}
    </span>
    {share && (
      <span>
        <b>{percentText(share)}</b>
        <small>{xOfN(share, unit)}</small>
      </span>
    )}
  </span>
)

export type Mini = { key: string; icon: ReactNode; share: ShareValue; off?: boolean }

type StripProps = { note?: string; items: Mini[] }

export const Strip = ({ note, items }: StripProps) =>
  items.length > 0 && (
    <ul className="rp-strip">
      {note && <li className="rp-says">{note}</li>}
      {items.map(({ key, icon, share, off }) => (
        <li key={key} className={cn(off && 'rp-off')}>
          <span>{icon}</span>
          {share.count}/{share.total}
        </li>
      ))}
    </ul>
  )

type TilesProps = { children: ReactNode }

export function Tiles({ children }: TilesProps) {
  return (
    <ul className="rp-grid">
      <TileList>{children}</TileList>
    </ul>
  )
}
