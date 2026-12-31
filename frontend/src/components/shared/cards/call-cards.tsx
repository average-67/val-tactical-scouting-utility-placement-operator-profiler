import { tipOn } from '@/lib/app/tips/tips'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { LeagueLine } from '@/components/shared/pictures/marks'
import { Button } from '@/components/ui/button'
import { stillMotion } from '@/lib/app/motion/motion'
import type { Go } from '@/lib/nav/go'
import { withLeague } from '@/components/shared/pictures/league'
import { countTip } from '@/lib/stats/tip-cards'
import { cn } from '@/lib/utils'
import { GoSign } from '@/components/shared/layout/go'

export type Picture = { ground?: ReactNode; art?: ReactNode; tone?: string }

type Versus = { own: number; league: number; percent?: boolean }

export type CallPage = Go

export type Call = Picture & {
  id: string
  page: CallPage
  title: string
  mark?: ReactNode
  value: string
  few?: boolean
  league?: string
  leagueCount?: string
  versus?: Versus
  place?: number
  note?: ReactNode
  sample: string
  test?: ReactNode
}

const ONLY_COUNT = /^[\d,/]+ (games?|maps?|rounds?|series)$/

const countOf = ({ value, sample }: Pick<Call, 'value' | 'sample'>) =>
  ONLY_COUNT.test(sample) || (value.endsWith('%') && /^\d/.test(sample)) ? sample : undefined

function cardTip({ title, ...said }: Call) {
  const count = countOf(said)
  return count ? countTip(title, { ...said, count }) : undefined
}

export type CallGroup = { name: string; calls: Call[] }

export const pictured = (
  src: string,
  place = 'turn inset-0 size-full object-cover object-[50%_25%] [--by:0deg]',
  glow = 'scale-200 saturate-150',
): Picture => ({
  ground: (
    <img
      src={src}
      alt=""
      className={cn('absolute inset-0 size-full object-cover blur-2xl', glow)}
    />
  ),
  art: <img src={src} alt="" className={cn('absolute max-w-none', place)} />,
})

type CallCardProps = CallGroup & { label: string; tall?: boolean }

const CARDS = 3

export function cardsOf(groups: CallGroup[], most = CARDS): CallCardProps[] {
  const filled = groups.filter((g) => g.calls.length > 0)
  const [fullest] = filled.toSorted((a, b) => b.calls.length - a.calls.length)
  return filled.flatMap((g) => {
    const cards = g === fullest ? Math.min(g.calls.length, most + 1 - filled.length) : 1
    return Array.from({ length: cards }, (_, i) => ({
      name: g.name,
      label: cards > 1 ? `${g.name} ${i + 1}` : g.name,
      calls: g.calls.filter((_, j) => j % cards === i),
    }))
  })
}

type CallCardsProps = { groups: CallGroup[]; cards?: number; tall?: boolean }

export const CallCards = ({ groups, cards, tall }: CallCardsProps) => (
  <ul className="grid auto-rows-[1fr_auto] gap-x-3 max-md:-mb-3 @max-xl:grid-cols-1 @xl:auto-cols-fr @xl:grid-flow-col @xl:grid-rows-[1fr_auto]">
    {cardsOf(groups, cards).map((g) => (
      <CallCard key={g.calls.map((c) => c.id).join()} {...g} tall={tall} />
    ))}
  </ul>
)

const TURN_MS = 8000

const stepOf = (el: HTMLElement) => el.scrollWidth / el.children.length

const slideOf = (el: HTMLElement) => Math.round(el.scrollLeft / stepOf(el))

function CallCard({ name, label, calls, tall }: CallCardProps) {
  const track = useRef<HTMLUListElement>(null)
  const heading = useRef<number>(null)
  const finger = useRef<{ x: number; y: number }>(null)
  const [at, setAt] = useState(0)
  const [turning, setTurning] = useState(calls.length > 1)
  const slides = calls.length > 1 ? [...calls, calls[0]] : calls
  const swap = (step: number) => {
    const el = track.current
    if (!el) return
    const show = (slide: number, behavior?: ScrollBehavior) =>
      el.scrollTo({ left: slide * stepOf(el), behavior })
    const end = step > 0 ? calls.length : 0
    let from = heading.current ?? slideOf(el)
    if (from === end) {
      from = calls.length - end
      show(from, 'instant')
    }
    heading.current = from + step
    show(from + step)
  }
  const press = (step: number) => {
    setTurning(false)
    swap(step)
  }
  const turn = useEffectEvent(() => {
    const inUse = track.current?.parentElement?.matches(':hover, :focus-within')
    if (!inUse && !document.hidden && !stillMotion()) swap(1)
  })
  useEffect(() => {
    if (!turning) return
    const timer = setInterval(() => turn(), TURN_MS)
    return () => clearInterval(timer)
  }, [turning])
  return (
    <li className="relative row-span-2 grid min-w-0 grid-cols-1 grid-rows-subgrid @max-xl:mb-3 overflow-hidden lift hover:has-[button:active]:-translate-y-0.5 hover:has-[button:active]:shadow-(--shadow-float) rounded-lg border border-border bg-(--lift-bg) text-foreground shadow-(--shadow-float) [--lift-bg:var(--raised)] in-data-[theme=dark]:[--foreground:#fff] in-data-[theme=dark]:[--lift-bg:#10161f] in-data-[theme=dark]:[--muted-foreground:rgb(255_255_255/0.8)] in-data-[theme=dark]:[--ring:#fff]">
      <ul
        ref={track}
        aria-label={label}
        onPointerDown={({ clientX: x, clientY: y }) => {
          heading.current = null
          finger.current = turning ? { x, y } : null
          setTurning(false)
        }}
        onTouchEnd={({ changedTouches }) => {
          const { clientX, clientY } = changedTouches[0]
          const from = finger.current
          if (from) setTurning(Math.abs(clientY - from.y) > Math.abs(clientX - from.x))
        }}
        onScroll={({ currentTarget: el }) => {
          const seen = slideOf(el)
          if (seen === heading.current) heading.current = null
          const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
          if (atEnd && heading.current === null) el.scrollTo({ left: 0, behavior: 'instant' })
          setAt(seen % calls.length)
        }}
        className="no-scrollbar row-span-2 grid bg-card auto-cols-[100%] grid-flow-col grid-rows-subgrid snap-x snap-mandatory overflow-x-auto overscroll-x-contain motion-safe:scroll-smooth"
      >
        {slides.map((c, i) => (
          <li
            key={i}
            inert={i === calls.length}
            style={{ background: c.tone }}
            className="relative isolate row-span-2 grid [clip-path:inset(0_1px_0_0)] snap-start snap-always grid-cols-1 grid-rows-subgrid overflow-hidden"
          >
            <Link
              {...c.page}
              aria-label={c.title}
              {...tipOn(cardTip(c))}
              className="call-link absolute inset-0 z-1 rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            />
            {c.ground}
            <div
              className={cn(
                'relative @container overflow-hidden',
                c.tone ? (tall ? 'min-h-87' : 'min-h-62') : 'min-h-42',
              )}
            >
              {c.art}
            </div>
            <CallText {...c} />
          </li>
        ))}
      </ul>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2">
        <span className="rounded-br-md bg-card px-4 py-1.5 text-label font-medium in-data-[theme=dark]:bg-black/60">
          {name}
        </span>
        {calls.length > 1 && (
          <span className="pointer-events-auto relative m-2 flex shrink-0 items-center max-md:m-0">
            <span
              aria-hidden
              className="absolute inset-0 rounded-md bg-card in-data-[theme=dark]:bg-black/60 max-md:inset-2"
            />
            <SwapButton label={`Previous call, ${label}`} onClick={() => press(-1)}>
              <ChevronLeft aria-hidden className="size-4" />
            </SwapButton>
            <span aria-hidden className="relative flex gap-1">
              {calls.map((c, i) => (
                <span
                  key={c.id}
                  className={cn(
                    'size-1.5 rounded-full',
                    i === at ? 'bg-foreground' : 'bg-foreground/40',
                  )}
                />
              ))}
            </span>
            <SwapButton label={`Next call, ${label}`} onClick={() => press(1)}>
              <ChevronRight aria-hidden className="size-4" />
            </SwapButton>
          </span>
        )}
      </div>
    </li>
  )
}

type SwapButtonProps = { label: string; onClick: () => void; children: ReactNode }

const SwapButton = ({ label, onClick, children }: SwapButtonProps) => (
  <Button
    variant="ghost"
    size="icon"
    aria-label={label}
    onClick={onClick}
    className="relative size-7 -outline-offset-2 max-md:size-11 max-md:-outline-offset-10"
  >
    {children}
  </Button>
)

type FilledBarProps = { width: number; line?: number }

const FilledBar = ({ width, line }: FilledBarProps) => (
  <span aria-hidden data-bar="" className="relative h-bar-sm rounded-full bg-foreground/15">
    <span
      className="absolute inset-y-0 left-0 rounded-full bg-bar"
      style={{ width: `${width}%` }}
    />
    {line !== undefined && <LeagueLine at={line} />}
  </span>
)

function VersusBar({ own, league, percent }: Versus) {
  const full = percent ? 100 : Math.max(own, league) * 1.25
  return <FilledBar width={(100 * own) / full} line={(100 * league) / full} />
}

const CallText = ({ title, mark, value, league, versus, place, note, sample, test }: Call) => (
  <div className="relative @container flex flex-col bg-card">
    <div className="flex flex-1 flex-col px-4 py-2.5 text-caption">
      <div className="grid grid-cols-[auto_1fr] items-baseline gap-x-2 @3xs:grid-cols-[1fr_auto] @3xs:gap-x-3">
        <h3 className="order-3 col-span-2 text-body leading-5 font-semibold @3xs:order-1 @3xs:col-span-1">
          {mark}
          {title}
          <GoSign />
        </h3>
        <p className="order-1 whitespace-nowrap @3xs:order-2 @3xs:text-right">
          <span className="font-label text-kpi-sm font-bold">{value}</span>
          {league && (
            <span className="xn ml-1.5 text-caption [&_svg]:size-3">{withLeague(league)}</span>
          )}
        </p>
        {note && <p className="order-4 col-span-2 text-pretty text-muted-foreground">{note}</p>}
      </div>
      <div className="mt-auto grid pt-1">
        {versus ? (
          <VersusBar {...versus} />
        ) : place !== undefined ? (
          <FilledBar width={place} />
        ) : (
          <span aria-hidden className="h-bar-sm border-t border-foreground/20" />
        )}
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3">
          <span className={cn(countOf({ value, sample }) && 'count')}>{sample}</span>
          {test && <span className="relative z-2 ml-auto">{test}</span>}
        </div>
      </div>
    </div>
  </div>
)
