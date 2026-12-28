import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { TileTools } from '@/components/shared/bento'
import type { Call } from '@/components/shared/call-cards'
import { Block } from '@/components/shared/layout'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { GlyphName } from '@/lib/game/glyphs'
import type { teamTarget } from '@/lib/nav/nav'
import { cn } from '@/lib/utils'

type Target = ReturnType<typeof teamTarget>

type HeroProps = {
  mark: GlyphName
  title: string
  lead: string
  sub: string
  /** the answer in one name */
  name: string
  note: string
  test?: ReactNode
  /** the picture behind it */
  ground: string
  /** who stands on it: a cut-out figure, a little taller than the tile */
  figure?: string
  /** where to try it out */
  plan: { label: string; to: Target }
  forecast: Target
  /** the whole answer in one sentence */
  children: ReactNode
}

/** What to do about an opponent: one name, one sentence, where to go next, and who to look out for. */
export const Hero = ({
  mark,
  title,
  lead,
  sub,
  name,
  note,
  test,
  ground,
  figure,
  plan,
  forecast,
  children,
}: HeroProps) => (
  <Block
    mark={mark}
    title={title}
    lead={lead}
    sub={sub}
    className="relative isolate overflow-x-clip not-print:[content-visibility:visible]"
    art={
      <>
        <div className="absolute inset-0 overflow-hidden rounded-lg">
          <img
            src={ground}
            alt=""
            className={cn(
              'absolute inset-y-0 right-0 h-full w-3/4 [mask-image:linear-gradient(to_right,transparent_15%,black_85%)] object-cover max-sm:opacity-20',
              figure ? 'opacity-45' : 'opacity-85',
            )}
          />
        </div>
        {figure && (
          <img
            src={figure}
            alt=""
            className="pointer-events-none absolute -right-40 bottom-0 h-[calc(100%+24px)] max-w-none max-sm:opacity-25 md:max-xl:right-0"
          />
        )}
      </>
    }
  >
    <div className="flex h-full max-w-[17rem] flex-col items-start">
      <p className="font-heading text-[calc(44px*var(--fs,1))] leading-none font-bold tracking-heading">
        {name}
      </p>
      <p className="mt-2 flex items-center gap-1.5 text-label text-muted-foreground">
        {note} {test}
      </p>
      <p data-attn="verdict" className="mt-4 text-section leading-6 font-medium text-pretty">
        {children}
      </p>
      <div className="mt-auto flex flex-wrap gap-2 pt-6">
        <Link {...plan.to} className={buttonVariants({ size: 'touch' })}>
          {plan.label}
        </Link>
        <Link {...forecast} className={buttonVariants({ variant: 'outline', size: 'touch' })}>
          Beat the forecast
        </Link>
      </div>
    </div>
  </Block>
)

/** One thing to expect: the number on the left, its picture on the right. */
export const Waits = ({ name, call }: { name: string; call: Call }) => (
  <Card asChild className="group/tile tile relative isolate min-h-40 overflow-hidden p-(--g)">
    <section>
      <div
        aria-hidden
        className="absolute inset-y-0 right-0 -z-10 w-1/2 [mask-image:linear-gradient(to_right,transparent,black_70%)] opacity-80 transition-opacity group-hover/tile:opacity-100"
      >
        {call.art}
      </div>
      <Link
        {...call.page}
        aria-label={call.title}
        className="absolute inset-0 rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      />
      <p className="text-label text-muted-foreground">{name}</p>
      <h3 className="mt-0.5 max-w-[9rem] font-bold text-pretty">{call.title}</h3>
      <p className="mt-2 font-label text-2xl leading-7 font-bold">{call.value}</p>
      <p className="max-w-[8rem] text-caption text-muted-foreground">
        {call.sample}
        {call.league && <span className="block">{call.league}</span>}
      </p>
      <span className="absolute right-3 bottom-3">{call.test}</span>
      <TileTools title={call.title} />
    </section>
  </Card>
)
