import type { Share } from '@/api/generated'
import { isSmall, percentOf } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

export type WaffleProps = {
  share: Share
  unit?: string
  label: string
  cap?: number
  onSquare?: (i: number) => void
}

// One square per game or round; past `cap` each square stands for total/cap and the caption keeps the true n.
export function Waffle({ share, unit = 'rounds', label, cap = 100, onSquare }: WaffleProps) {
  if (share.total === 0)
    return <p className="text-label text-faint">{label}: none in this window</p>
  const n = Math.min(share.total, cap)
  const filled = Math.round((share.count * n) / share.total)
  const small = isSmall(share)
  const each = share.total / n
  return (
    <figure>
      <div
        role="img"
        aria-label={`${label}: ${share.count} of ${share.total} ${unit}`}
        className="flex flex-wrap gap-0.5"
        style={{ maxWidth: `${Math.min(n, 20) * 0.875}rem` }}
      >
        {Array.from({ length: n }, (_, i) => {
          const cls = cn(
            'size-3 rounded-[2px]',
            i < filled ? (small ? 'bg-muted-foreground' : 'bg-primary') : 'bg-track',
          )
          return onSquare ? (
            <button
              key={i}
              type="button"
              aria-label={`${label}, square ${i + 1} of ${n}`}
              onClick={() => onSquare(i)}
              className={cn(cls, 'focus-visible:outline-2 focus-visible:outline-ring')}
            />
          ) : (
            <span key={i} aria-hidden className={cls} />
          )
        })}
      </div>
      <figcaption
        className={cn('mt-1 text-label', small ? 'text-muted-foreground' : 'text-foreground')}
      >
        {label}: {share.count} of {share.total} {unit}
        {!small && <span className="xn"> ({percentOf(share)}%)</span>}
        {each > 1 && <span className="xn"> (each square about {Number(each.toFixed(1))})</span>}
      </figcaption>
    </figure>
  )
}
