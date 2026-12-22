import { type ReactNode, useLayoutEffect, useRef } from 'react'
import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Hint } from './hint'
import { Card } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export type Line = { lead: string; rest: ReactNode }

type VerdictProps = { line?: Line; empty: string; children?: ReactNode }

// The page's answer in one sentence, its numbers beside it: the visual under it says the rest.
export const Verdict = ({ line, empty, children }: VerdictProps) => (
  <Card asChild className="mt-(--g) px-(--g) py-3">
    <section
      data-attn="verdict"
      className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-muted-foreground"
    >
      {line ? (
        <>
          <p className="text-lg leading-7 font-semibold text-foreground">{line.lead}</p>
          <div>{line.rest}</div>
        </>
      ) : (
        <p>{empty}</p>
      )}
      {children}
    </section>
  </Card>
)

type Grid2Props = { children: ReactNode }

// a block left alone on its row takes the whole row
export const Grid2 = ({ children }: Grid2Props) => (
  <div className="mt-(--g) grid grid-cols-[minmax(0,1fr)] gap-(--g) xl:grid-cols-2 xl:[&>*:last-child:nth-child(odd)]:col-span-2">
    {children}
  </div>
)

type BlockProps = {
  title: string
  // the full reading, behind the title
  sub?: ReactNode
  // one short line in view: what to do here, or how to read it
  lead?: ReactNode
  children: ReactNode
  className?: string
  aside?: ReactNode
}

export function Block({ title, sub, lead, children, className, aside }: BlockProps) {
  const heading = (
    <h2 className="text-lg leading-6 font-bold">
      {sub ? (
        <Hint side="right" tip={sub}>
          {title}
          <Info aria-hidden className="ml-2 inline size-3.5 text-faint" />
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
        {lead && <p className="mt-1 max-w-[70ch] text-muted-foreground">{lead}</p>}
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
  const box = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  // the raised part slides to the chosen option; at first, and when the text reflows, it is just there
  useLayoutEffect(() => {
    const place = (glide: boolean) => {
      const on = box.current?.querySelector<HTMLElement>('[data-state=on]')
      const p = pill.current
      if (!p || !on) return
      p.style.transition = glide ? '' : 'none'
      p.style.translate = `${on.offsetLeft}px ${on.offsetTop}px`
      p.style.width = `${on.offsetWidth}px`
      p.style.height = `${on.offsetHeight}px`
    }
    place(!!pill.current?.style.width)
    const sizes = new ResizeObserver(() => place(false))
    if (box.current) sizes.observe(box.current)
    return () => sizes.disconnect()
  }, [value, options.length])
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-x-2">
      <span aria-hidden className="text-label text-muted-foreground">
        {label}
      </span>
      <ToggleGroup
        ref={box}
        value={[value]}
        aria-label={label}
        className="relative inline-flex min-h-8 w-fit max-w-full flex-wrap items-center rounded-md border border-border p-px"
      >
        <span
          ref={pill}
          aria-hidden
          className="seg-pill absolute top-0 left-0 rounded-sm bg-secondary shadow-[0_1px_2px_rgb(var(--shadow-ink)/0.4)]"
        />
        {options.map(([v, text]) => (
          <ToggleGroupItem
            key={v}
            value={v}
            onClick={() => onChange(v)}
            className={cn(
              'relative h-7 rounded-sm px-2.5 text-label focus-visible:outline-2 focus-visible:outline-ring',
              value === v
                ? 'font-medium text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {text}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </span>
  )
}
