import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Hint } from './hint'
import { Card } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export type Line = { lead: string; rest: ReactNode }

type VerdictProps = {
  lines: Line[]
  empty: string
  image?: ReactNode
  compact?: boolean
}

export function Verdict({ lines, empty, image, compact }: VerdictProps) {
  return (
    <Card
      asChild
      className={cn('relative mt-(--g) overflow-hidden', compact ? 'px-(--g) py-4' : 'p-(--g)')}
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
                        : 'text-[length:calc(22px*var(--fs,1))] leading-7 tracking-[-0.01em] sm:text-answer sm:leading-[38px]'),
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

type KpiStripProps = { children: ReactNode }

export const KpiStrip = ({ children }: KpiStripProps) => (
  <div className="mt-(--g) grid grid-cols-2 gap-(--g) lg:grid-cols-4">{children}</div>
)

type Grid2Props = { children: ReactNode }

export const Grid2 = ({ children }: Grid2Props) => (
  <div className="mt-(--g) grid grid-cols-[minmax(0,1fr)] items-start gap-(--g) xl:grid-cols-2">
    {children}
  </div>
)

type BlockProps = {
  title: string
  sub?: ReactNode
  children: ReactNode
  className?: string
  aside?: ReactNode
}

export function Block({ title, sub, children, className, aside }: BlockProps) {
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
        'min-w-0 p-(--g) not-print:[contain-intrinsic-block-size:auto_320px] not-print:[content-visibility:auto]',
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

type NoteProps = { children: ReactNode }

export const Note = ({ children }: NoteProps) => <p className="text-muted-foreground">{children}</p>

type SegProps<T extends string> = {
  label: string
  value: T
  options: readonly (readonly [T, ReactNode])[]
  onChange: (v: T) => void
}

export function Seg<T extends string>({ label, value, options, onChange }: SegProps<T>) {
  return (
    <ToggleGroup
      value={[value]}
      aria-label={label}
      className="inline-flex min-h-8 w-fit max-w-full flex-wrap items-center rounded-md border border-input p-0.5 transition-colors hover:border-brand"
    >
      {options.map(([v, text]) => (
        <ToggleGroupItem
          key={v}
          value={v}
          onClick={() => onChange(v)}
          className={cn(
            'h-7 rounded-[4px] px-2.5 text-label focus-visible:outline-2 focus-visible:outline-ring',
            value === v
              ? 'bg-secondary font-medium text-foreground'
              : 'text-muted-foreground hover:bg-accent-tint hover:text-foreground',
          )}
        >
          {text}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
