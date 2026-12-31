import { type TipData, tipText } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips'
import { useState } from 'react'
import { cn } from '@/lib/utils'

export type StackPart = {
  key: string
  count: number
  fill: string
  text?: string
  tip?: TipData
}

type StackProps = { parts: StackPart[]; total: number; few?: boolean }

export function Stack({ parts, total, few }: StackProps) {
  const [chosen, setChosen] = useState<string>()
  const shown = parts.filter((p) => p.count > 0)
  const rest = total - shown.reduce((sum, p) => sum + p.count, 0)
  const named = shown.some((p) => p.text)
  const width = (count: number) => ({ width: `${(100 * count) / total}%` })
  return (
    <div className="flex items-end gap-0.5">
      {shown.map(({ key, count, fill, text, tip }) => (
        <span
          key={key}
          {...tipOn(tip)}
          role={tip && 'img'}
          aria-label={tip && tipText(tip)}
          tabIndex={tip ? 0 : undefined}
          onPointerEnter={() => setChosen(key)}
          onPointerLeave={() => setChosen(undefined)}
          className={cn(
            'grid min-w-2 gap-1 rounded-xs text-center text-label leading-4.5 transition-opacity duration-(--dur) ease-(--ease) focus-visible:outline-2 focus-visible:outline-ring',
            chosen && chosen !== key && 'opacity-40',
          )}
          style={width(count)}
        >
          {named && (
            <span className="h-4.5 overflow-hidden before:inline-block">
              <span
                className={cn(
                  'inline-block font-medium whitespace-nowrap',
                  few && 'text-muted-foreground',
                )}
              >
                {text}
              </span>
            </span>
          )}
          <span className={cn('h-bar rounded-full', fill, few && 'opacity-few')} />
        </span>
      ))}
      {rest > 0 && <span className="h-bar min-w-2 rounded-full bg-track" style={width(rest)} />}
    </div>
  )
}
