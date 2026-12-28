import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { Call } from '@/components/shared/call-cards'
import { Card } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import type { teamTarget } from '@/lib/nav/nav'
import { cn } from '@/lib/utils'

type Target = ReturnType<typeof teamTarget>

type HeroProps = {
  title: string
  /** the answer in one name */
  name: string
  note: string
  test?: ReactNode
  /** the picture behind it */
  ground: string
  /** who stands on the card: a cut-out figure, taller than the card */
  figure?: string
  plan: { label: string; to: Target }
  forecast: Target
  className?: string
  children: ReactNode
}

/** The answer on one card: the name, the sentence, and a figure who stands out of the frame. */
export const Hero = ({
  title,
  name,
  note,
  test,
  ground,
  figure,
  plan,
  forecast,
  className,
  children,
}: HeroProps) => (
  <Card asChild className={cn('relative isolate overflow-x-clip rounded-xl p-6', className)}>
    <section>
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-xl">
        <img
          src={ground}
          alt=""
          className="absolute inset-y-0 right-0 h-full w-4/5 [mask-image:linear-gradient(to_right,transparent,black)] object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-linear-to-r from-card from-25% via-card/75 via-55% to-brand/20" />
      </div>
      {figure && (
        <img
          src={figure}
          alt=""
          className="pointer-events-none absolute -right-32 md:max-xl:right-0 min-[90rem]:-right-24 bottom-0 -z-10 h-[calc(100%+48px)] max-w-none max-sm:opacity-30"
        />
      )}
      <div className="flex h-full flex-col sm:max-w-[21rem] xl:max-w-[17.5rem] min-[90rem]:max-w-[21rem] items-start">
        <h2 className="text-section leading-5 font-bold">{title}</h2>
        <p className="mt-3 font-heading text-[56px] leading-[0.95] font-bold tracking-heading text-brand">
          {name}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-label text-muted-foreground">
          {note} {test}
        </p>
        <p data-attn="verdict" className="mt-4 text-section leading-6 font-medium text-pretty">
          {children}
        </p>
        <div className="mt-auto flex flex-wrap gap-2 pt-5">
          <Link {...plan.to} className={buttonVariants({ size: 'touch' })}>
            {plan.label}
          </Link>
          <Link {...forecast} className={buttonVariants({ variant: 'outline', size: 'touch' })}>
            Beat the forecast
          </Link>
        </div>
      </div>
    </section>
  </Card>
)

const TINT = {
  gold: 'from-[#6b5320]/35 border-[#8a6a2e]/40',
  violet: 'from-[#5b3fa0]/35 border-[#6d55b8]/40',
}

type WaitingProps = { name: string; call: Call; tint: keyof typeof TINT; className?: string }

/** What waits on that map: the number on the left, the place on the right. */
export const Waiting = ({ name, call, tint, className }: WaitingProps) => (
  <Card
    className={cn(
      'group relative isolate min-h-40 overflow-hidden rounded-xl bg-linear-to-br to-card p-4',
      TINT[tint],
      className,
    )}
  >
    <div
      aria-hidden
      className="absolute inset-y-0 right-0 -z-10 w-1/2 [mask-image:linear-gradient(to_right,transparent,black_60%)]"
    >
      {call.art}
    </div>
    <Link
      {...call.page}
      aria-label={call.title}
      className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-ring"
    />
    <p className="text-label text-muted-foreground">{name}</p>
    <h3 className="mt-0.5 max-w-[8.5rem] text-body leading-5 font-bold text-pretty">
      {call.title}
    </h3>
    <p className="mt-2 font-label text-2xl leading-7 font-bold">{call.value}</p>
    <p className="max-w-[8rem] text-caption text-muted-foreground">
      {call.sample}
      {call.league && <span className="block">{call.league}</span>}
    </p>
    <span className="absolute right-3 bottom-3">{call.test}</span>
  </Card>
)
