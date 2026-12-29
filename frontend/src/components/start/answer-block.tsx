import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { type Call, CallCards } from '@/components/shared/call-cards'
import { Block } from '@/components/shared/layout'
import { buttonVariants } from '@/components/ui/button'
import type { GlyphName } from '@/lib/game/glyphs'
import { chooseTarget, teamTarget } from '@/lib/nav/nav'

type AnswerBlockProps = {
  mark: GlyphName
  title: string
  lead: string
  sub: string
  /** the whole answer in one sentence */
  children: ReactNode
  calls: { name: string; calls: Call[] }[]
  /** where to try it out */
  plan: { label: string; to: ReturnType<typeof teamTarget> }
  forecast: ReturnType<typeof teamTarget>
}

/** What to do about an opponent: one sentence, up to three calls, and where to go next. */
export const AnswerBlock = ({
  mark,
  title,
  lead,
  sub,
  children,
  calls,
  plan,
  forecast,
}: AnswerBlockProps) => (
  <Block mark={mark} title={title} lead={lead} sub={sub}>
    <p
      data-attn="verdict"
      className="mb-4 max-w-[60ch] text-lg leading-7 font-semibold text-pretty"
    >
      {children}
    </p>
    <CallCards groups={calls} />
    <div className="mt-4 flex flex-wrap gap-2">
      <Link {...plan.to} className={buttonVariants({ size: 'touch' })}>
        {plan.label}
      </Link>
      <Link {...forecast} className={buttonVariants({ variant: 'outline', size: 'touch' })}>
        Beat the forecast
      </Link>
      <Link {...chooseTarget()} className={buttonVariants({ variant: 'outline', size: 'touch' })}>
        Scout another team
      </Link>
    </div>
  </Block>
)
