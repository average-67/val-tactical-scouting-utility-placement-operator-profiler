import { type ReactNode, useLayoutEffect, useRef } from 'react'
import { tipOn } from '@/lib/app/tips/tips'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { cn } from '@/lib/utils'
import { TileTools } from './bento'
import { Glyph } from '@/components/shared/pictures/glyph'
import { Hint } from '@/components/shared/tips/hint'
import { fewKey } from '@/components/shared/charts/legend'
import { withCounts } from '@/components/shared/charts/share'
import { Card } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export type Line = { lead: string; rest: ReactNode }

type TitleTipProps = { tip?: ReactNode; children: ReactNode }

const TitleTip = ({ tip, children }: TitleTipProps) =>
  tip ? (
    <Hint side="right" tip={tip} plain>
      {children}
    </Hint>
  ) : (
    children
  )

type BlockProps = {
  mark: GlyphName
  title: string
  lead?: ReactNode
  sub?: ReactNode
  children: ReactNode
  className?: string
  test?: ReactNode
  aside?: ReactNode
  controls?: ReactNode
  busy?: boolean
  art?: ReactNode
  few?: string
}

export function Block({
  mark,
  title,
  sub,
  lead,
  children,
  className,
  test,
  aside,
  controls,
  busy,
  art,
  few,
}: BlockProps) {
  const [first, ...rest] = [lead, sub, few && `${fewKey(few)}.`].filter(Boolean)
  const tip = rest.length ? (
    <>
      <span className="block">{first}</span>
      <span className="mt-2 block border-t border-border pt-2 text-muted-foreground">
        {rest.map((said, i) => (
          <span key={i} className="block not-first:mt-1">
            {said}
          </span>
        ))}
      </span>
    </>
  ) : (
    first
  )
  return (
    <Card
      asChild
      data-tone={TONE[mark]}
      data-settling={busy || undefined}
      aria-busy={busy}
      className={cn(
        'group/tile tile flex min-w-0 flex-col p-(--g) not-print:[contain-intrinsic-block-size:auto_320px] not-print:[content-visibility:auto]',
        className,
      )}
    >
      <section>
        {art && (
          <div aria-hidden className="absolute inset-0 -z-10">
            {art}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 max-md:in-data-tile:pr-10 md:pointer-coarse:in-data-tile:pr-18">
          <div
            className={cn(
              'flex min-w-0 gap-2.5 text-lg leading-6 max-md:items-center pointer-coarse:min-h-11 pointer-coarse:items-center',
              art && 'sm:max-w-[60%]',
            )}
          >
            <Glyph name={mark} className="size-[18px] shrink-0 text-tone md:mt-[3px]" />
            <div className="min-w-0 whitespace-nowrap [text-wrap-style:balance]">
              <h2 className="inline font-bold">
                <TitleTip tip={tip}>
                  <span className="whitespace-normal">{title}</span>
                </TitleTip>
              </h2>
              {test && <span className="ml-0.5 *:align-top">{test}</span>}
            </div>
          </div>
          {aside && <span className="xn">{withCounts(aside)}</span>}
          <TileTools title={title} />
        </div>
        {controls && <div className="mt-3.5 flex flex-wrap items-center gap-2">{controls}</div>}
        <div data-body="" className={cn('@container grow', controls ? 'mt-4' : 'mt-3.5')}>
          {children}
        </div>
      </section>
    </Card>
  )
}

type PartProps = { title: ReactNode; note?: ReactNode; children: ReactNode; className?: string }

export const Part = ({ title, note, children, className }: PartProps) => (
  <section className={cn('min-w-0', className)}>
    <h3 className="mb-2 text-label font-medium text-muted-foreground">
      {title}
      {note && <span className="font-normal text-faint">, {note}</span>}
    </h3>
    {children}
  </section>
)

type NoteProps = { children: ReactNode }

export const Note = ({ children }: NoteProps) => <p className="text-muted-foreground">{children}</p>

export const SubHead = ({ children }: NoteProps) => (
  <h3 className="mb-2 text-label font-medium text-muted-foreground">{children}</h3>
)

type SegProps<T extends string> = {
  label: string
  quiet?: boolean
  value: T
  options: readonly (readonly [T, ReactNode, string?])[]
  onChange: (v: T) => void
}

export function Seg<T extends string>({ label, quiet, value, options, onChange }: SegProps<T>) {
  const box = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const place = (glide: boolean) => {
      const on = box.current?.querySelector<HTMLElement>('[data-state=on]')
      const p = pill.current
      if (!p) return
      if (!on) return p.removeAttribute('style')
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
    <span className="inline-flex min-h-8 w-fit max-w-full flex-wrap items-center rounded-md border border-border bg-card p-px">
      {!quiet && (
        <span aria-hidden className="pr-1 pl-2.5 text-label text-faint">
          {label}
        </span>
      )}
      <ToggleGroup
        ref={box}
        value={[value]}
        aria-label={label}
        className="relative inline-flex w-fit max-w-full flex-wrap items-center max-md:gap-y-4"
      >
        <span
          ref={pill}
          aria-hidden
          className="seg-pill absolute top-0 left-0 rounded-sm bg-secondary shadow-[0_1px_2px_rgb(var(--shadow-ink)/0.4)]"
        />
        {options.map(([v, text, name]) => (
          <ToggleGroupItem
            key={v}
            value={v}
            aria-label={name}
            {...tipOn(name)}
            onClick={() => onChange(v)}
            className={cn(
              'tap relative h-7 rounded-sm px-2.5 text-label focus-visible:outline-2 focus-visible:outline-ring',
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
