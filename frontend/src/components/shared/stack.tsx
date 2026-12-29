import { useState } from 'react'
import { cn } from '@/lib/utils'

export type StackPart = {
  key: string
  count: number
  fill: string
  text?: string
  tip?: string
  /** Percent of the part that stays bright, the rest is darker. */
  bright?: number
}

type StackProps = {
  parts: StackPart[]
  total: number
  league?: { parts: StackPart[]; total: number }
  few?: boolean
  sm?: boolean
}

export function Stack({ parts, total, league, few, sm }: StackProps) {
  const [chosen, setChosen] = useState<string>()
  return (
    <div className={cn('grid gap-1', few && 'opacity-few')}>
      <Line parts={parts} total={total} sm={sm} chosen={chosen} onChoose={setChosen} />
      {league && (
        <div className="opacity-60">
          <Line {...league} sm chosen={chosen} onChoose={setChosen} />
        </div>
      )}
    </div>
  )
}

type LineProps = Pick<StackProps, 'parts' | 'total' | 'sm'> & {
  chosen?: string
  onChoose: (key?: string) => void
}

const Line = ({ parts, total, sm, chosen, onChoose }: LineProps) => (
  <div className={cn('flex gap-0.5 rounded-[2px] bg-track', sm ? 'h-bar' : 'h-stack')}>
    {parts.map(
      ({ key, count, fill, text, tip, bright }) =>
        count > 0 && (
          <span
            key={key}
            data-tip={tip}
            tabIndex={tip ? 0 : undefined}
            onPointerEnter={() => onChoose(key)}
            onPointerLeave={() => onChoose()}
            className={cn(
              '@container relative isolate flex min-w-1 items-center justify-center overflow-hidden rounded-[2px] text-label font-medium whitespace-nowrap transition-[opacity,margin] duration-(--dur) ease-(--ease) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
              fill,
              chosen === key && (sm ? '-my-0.5' : '-my-[3px]'),
              chosen && chosen !== key && 'opacity-40',
            )}
            style={{ width: `${(100 * count) / total}%` }}
          >
            {bright !== undefined && bright < 100 && (
              <span
                aria-hidden
                className="absolute inset-y-0 right-0 -z-1 bg-black opacity-36"
                style={{ width: `${100 - bright}%` }}
              />
            )}
            {!sm && text && (
              <span
                className={cn(
                  'hidden px-1',
                  text.length < 3 ? '@min-[1.625rem]:inline' : '@min-[2.25rem]:inline',
                )}
              >
                {text}
              </span>
            )}
          </span>
        ),
    )}
  </div>
)
