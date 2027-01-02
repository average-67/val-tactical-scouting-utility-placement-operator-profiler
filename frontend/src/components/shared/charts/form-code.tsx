import { APP } from '@/lib/game/app'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'

const SHOWN = 40

type FormCodeProps = { won: boolean[]; className?: string }

export function FormCode({ won, className }: FormCodeProps) {
  const last = won.slice(-SHOWN)
  if (last.length === 0) return null
  const record = `${last.filter(Boolean).length} won`
  const sample = `Last ${unitCount(last.length, APP.unit)}`
  return (
    <figure
      role="img"
      aria-label={`${sample}, oldest first: ${record}`}
      className={cn('w-max max-w-full', className)}
    >
      <span className="flex h-6 items-end gap-0.5">
        {last.map((w, i) => (
          <span
            key={i}
            className={cn('w-0.75 grow', w ? 'h-full bg-bar' : 'h-2/5 bg-muted-foreground/60')}
          />
        ))}
      </span>
      <figcaption className="mt-1 flex justify-between gap-3 border-t border-foreground/40 pt-1 font-label text-mark tabular-nums">
        <span>{sample}</span>
        <span>{record}</span>
      </figcaption>
    </figure>
  )
}
