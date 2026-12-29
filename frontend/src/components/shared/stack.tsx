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

type StackProps = { parts: StackPart[]; total: number; few?: boolean }

const COVER = 0.65

const labelAt = (bright = 100) =>
  bright < 50 ? { right: 0, width: `${100 - bright}%` } : { left: 0, width: `${bright}%` }

export function Stack({ parts, total, few }: StackProps) {
  const [chosen, setChosen] = useState<string>()
  return (
    <div className="flex h-stack gap-0.5 rounded-[2px] bg-track">
      {parts.map(
        ({ key, count, fill, short, text, tip, bright }) =>
          count > 0 && (
            <span
              key={key}
              data-tip={tip}
              role={tip && 'img'}
              aria-label={tip}
              tabIndex={tip ? 0 : undefined}
              onPointerEnter={() => setChosen(key)}
              onPointerLeave={() => setChosen(undefined)}
              className={cn(
                'relative min-w-1 overflow-hidden rounded-[2px] text-label font-medium whitespace-nowrap transition-[opacity,margin] duration-(--dur) ease-(--ease) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                fill,
                chosen === key && '-my-[3px]',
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
              <span
                className={cn(
                  'absolute inset-y-0 overflow-hidden px-0.5 text-center leading-(--spacing-stack) whitespace-normal before:inline-block',
                  bright !== undefined && bright < 50 && 'text-white',
                  few && 'text-foreground',
                )}
                style={labelAt(bright)}
              >
                {[short, text].filter(Boolean).join(' ')}
              </span>
            </span>
          ),
      )}
    </div>
  )
}
