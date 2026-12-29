import { useState } from 'react'
import { cn } from '@/lib/utils'

export type StackPart = {
  key: string
  count: number
  fill: string
  short?: string
  text?: string
  tip?: string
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
    <div className="grid gap-1">
      <Line parts={parts} total={total} few={few} sm={sm} chosen={chosen} onChoose={setChosen} />
      {league && (
        <div className="opacity-60">
          <Line {...league} sm chosen={chosen} onChoose={setChosen} />
        </div>
      )}
    </div>
  )
}

const COVER = 0.65

type LineProps = Pick<StackProps, 'parts' | 'total' | 'few' | 'sm'> & {
  chosen?: string
  onChoose: (key?: string) => void
}

const roomFor = (text: string, short?: string) => {
  if (short) return 'pl-1 @min-[2.75rem]:inline'
  return text.length < 3 ? '@min-[1.125rem]:inline' : '@min-[1.75rem]:inline'
}

const labelAt = (bright = 100) =>
  bright < 50 ? { right: 0, width: `${100 - bright}%` } : { left: 0, width: `${bright}%` }

const Line = ({ parts, total, few, sm, chosen, onChoose }: LineProps) => (
  <div className={cn('flex gap-0.5 rounded-[2px] bg-track', sm ? 'h-bar' : 'h-stack')}>
    {parts.map(
      ({ key, count, fill, short, text, tip, bright }) =>
        count > 0 && (
          <span
            key={key}
            data-tip={tip}
            role={tip && 'img'}
            aria-label={tip}
            tabIndex={tip ? 0 : undefined}
            onPointerEnter={() => onChoose(key)}
            onPointerLeave={() => onChoose()}
            className={cn(
              'relative min-w-1 overflow-hidden rounded-[2px] text-label font-medium whitespace-nowrap transition-[opacity,margin] duration-(--dur) ease-(--ease) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
              fill,
              chosen === key && (sm ? '-my-0.5' : '-my-[3px]'),
              chosen && chosen !== key && 'opacity-40',
            )}
            style={{ width: `${(100 * count) / total}%` }}
          >
            {bright !== undefined && bright < 100 && (
              <span
                aria-hidden
                className="absolute inset-y-0 right-0 bg-black opacity-40"
                style={{ width: `${100 - bright}%` }}
              />
            )}
            {few && (
              <span
                aria-hidden
                className="absolute inset-0 bg-track opacity-few"
                style={{ opacity: COVER }}
              />
            )}
            {!sm && (
              <span
                className={cn(
                  '@container absolute inset-y-0 flex items-center justify-center',
                  bright !== undefined && bright < 50 && 'text-white',
                  few && 'text-foreground',
                )}
                style={labelAt(bright)}
              >
                {short}
                {text && <span className={cn('hidden', roomFor(text, short))}>{text}</span>}
              </span>
            )}
          </span>
        ),
    )}
  </div>
)
