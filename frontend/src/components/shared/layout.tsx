import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Hint } from './hint'
import { Card } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export type Line = { lead: string; rest: ReactNode }

export function Verdict({
  lines,
  empty,
  image,
  compact,
}: {
  lines: Line[]
  empty: string
  image?: ReactNode
  compact?: boolean
}) {
  return (
    <Card
      asChild
      className={cn('relative mt-[18px] overflow-hidden', compact ? 'px-5 py-4' : 'p-6')}
    >
      <section data-attn="verdict">
        {image && !compact && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/3 items-center justify-end opacity-35 sm:flex"
            style={{
              maskImage: 'linear-gradient(90deg, transparent, black 60%)',
              WebkitMaskImage: 'linear-gradient(90deg, transparent, black 60%)',
            }}
          >
            {image}
          </div>
        )}
        {lines.length === 0 ? (
          <p className="relative max-w-[65ch] text-section text-muted-foreground">{empty}</p>
        ) : (
          <ol className={cn('relative space-y-3', !compact && 'max-w-[62%] max-sm:max-w-none')}>
            {lines.slice(0, 3).map((l, i) => (
              <li key={l.lead} className="max-w-[65ch]">
                <div
                  className={cn(
                    'font-semibold',
                    i === 0 &&
                      (compact
                        ? 'text-page'
                        : 'text-[22px] leading-7 tracking-[-0.01em] sm:text-answer sm:leading-[38px]'),
                  )}
                >
                  {l.lead}
                </div>
                <div className="mt-0.5 text-muted-foreground">{l.rest}</div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </Card>
  )
}

export const KpiStrip = ({ children }: { children: ReactNode }) => (
  <div className="mt-[18px] grid grid-cols-2 gap-[18px] lg:grid-cols-4">{children}</div>
)

export const Grid2 = ({ children }: { children: ReactNode }) => (
  <div className="mt-[18px] grid grid-cols-[minmax(0,1fr)] items-start gap-[18px] xl:grid-cols-2">
    {children}
  </div>
)

export function Block({
  title,
  sub,
  children,
  className,
  aside,
}: {
  title: string
  sub?: ReactNode
  children: ReactNode
  className?: string
  aside?: ReactNode
}) {
  const heading = (
    <h2 className="text-base font-bold">
      {sub ? (
        <Hint side="right" tip={sub}>
          {title}
        </Hint>
      ) : (
        title
      )}
    </h2>
  )
  return (
    <Card
      asChild
      className={cn(
        'min-w-0 px-5 pt-[18px] pb-4 not-print:[contain-intrinsic-block-size:auto_320px] not-print:[content-visibility:auto]',
        className,
      )}
    >
      <section>
        {aside ? (
          <div className="flex flex-wrap items-baseline gap-x-2">
            {heading}
            {aside}
          </div>
        ) : (
          heading
        )}
        <div className="mt-3.5">{children}</div>
      </section>
    </Card>
  )
}

export const Note = ({ children }: { children: ReactNode }) => (
  <p className="text-muted-foreground">{children}</p>
)

export function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (v: T) => void
}) {
  return (
    <ToggleGroup value={[value]} aria-label={label} className="flex flex-wrap gap-1">
      {options.map(([v, text]) => (
        <ToggleGroupItem
          key={v}
          value={v}
          onClick={() => onChange(v)}
          className={cn(
            'rounded-chip border border-input px-2 py-1 font-label text-label font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            value === v && 'border-primary bg-accent-tint text-foreground',
          )}
        >
          {text}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
