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

export type HeroStat = { label: string; value: ReactNode; sample?: string; tip?: string }

type HeroProps = {
  mark: GlyphName
  title: string
  lead?: string
  sub?: string
  /** the answer in one name */
  name: ReactNode
  note?: ReactNode
  test?: ReactNode
  /** the picture behind it */
  ground?: string
  /** who stands on it: a cut-out figure, a little taller than the tile */
  figure?: string
  /** drawn on the right where no figure stands: a gun, a piece of the map */
  art?: ReactNode
  /** up to three numbers under a line */
  stats?: HeroStat[]
  /** where to go from here, the main one first */
  actions?: { label: string; to: ReturnType<typeof teamTarget> }[]
  /** the whole answer in one sentence */
  children?: ReactNode
}

/** The answer of a page: one name, one sentence, its numbers, and who or what it is about. The first tile of every page. */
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
  art,
  stats = [],
  actions = [],
  children,
}: HeroProps) => (
  <Block
    mark={mark}
    title={title}
    lead={lead}
    sub={sub}
    className="turns relative isolate overflow-x-clip not-print:[content-visibility:visible]"
    art={
      <>
        <div className="absolute inset-0 overflow-hidden rounded-lg">
          {ground && (
            <img
              src={ground}
              alt=""
              fetchPriority="high"
              className={cn(
                'absolute inset-y-0 right-0 h-full w-3/4 [mask-image:linear-gradient(to_right,transparent_25%,black_90%)] object-cover object-[50%_25%] max-sm:opacity-20',
                figure || art ? 'opacity-45' : 'opacity-85',
              )}
            />
          )}
          {art && (
            <div className="absolute inset-y-0 right-0 w-3/5 [mask-image:linear-gradient(to_right,transparent,black_45%)] max-sm:opacity-25">
              {art}
            </div>
          )}
        </div>
        {figure && (
          <img
            key={figure}
            src={figure}
            alt=""
            fetchPriority="high"
            className="stand pointer-events-none absolute -right-40 bottom-0 h-[108%] max-h-[31rem] max-w-none max-sm:opacity-25 md:max-xl:right-6 @2xl:-right-14"
          />
        )}
      </>
    }
  >
    <div className="flex h-full max-w-[17rem] flex-col items-start @xl:max-w-[24rem]">
      <p className="font-heading text-[calc(44px*var(--fs,1))] leading-none font-bold tracking-heading text-balance break-words">
        {name}
      </p>
      {(note || test) && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-label text-muted-foreground">
          {note} {test}
        </p>
      )}
      {children && (
        <div data-attn="verdict" className="mt-4 text-section leading-6 font-medium text-pretty">
          {children}
        </div>
      )}
      {stats.length > 0 && (
        <dl className="mt-auto grid w-full auto-cols-fr gap-x-5 gap-y-3 pt-6 max-sm:grid-cols-2 sm:grid-flow-col">
          {stats.map((s) => (
            <div key={s.label} data-tip={s.tip} className="border-t border-foreground/25 pt-2.5">
              <dt className="text-label font-medium">{s.label}</dt>
              <dd className="mt-1 font-label text-2xl leading-7 font-bold">
                {s.value}
                {s.sample && (
                  <span className="xn block font-sans leading-4 font-normal">{s.sample}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {actions.length > 0 && (
        <div className={cn('flex flex-wrap gap-2 pt-6', stats.length === 0 && 'mt-auto')}>
          {actions.map((a, i) => (
            <Link
              key={a.label}
              {...a.to}
              className={buttonVariants({ variant: i ? 'outline' : 'default', size: 'touch' })}
            >
              {a.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  </Block>
)

/** One more thing beside the answer: the number on the left, its picture on the right. */
export const PictureTile = ({ name, call }: { name: string; call: Omit<Call, 'id'> }) => (
  <Card asChild className="group/tile tile turns relative isolate min-h-40 overflow-hidden p-(--g)">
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
      <h3 className="mt-0.5 max-w-[9rem] font-bold text-pretty @xs:max-w-[12rem]">{call.title}</h3>
      <p className="mt-2 font-label text-2xl leading-7 font-bold">{call.value}</p>
      <p className="max-w-[8rem] text-caption text-muted-foreground @xs:max-w-[12rem]">
        {call.sample}
        {call.league && <span className="block">{call.league}</span>}
      </p>
      {call.test && (
        <span className="absolute right-3 bottom-3 grid rounded-sm bg-card">{call.test}</span>
      )}
      <TileTools title={call.title} />
    </section>
  </Card>
)
