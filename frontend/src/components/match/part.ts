import type { ReactNode } from 'react'
import type { HistorySeries } from '@/api/generated'
import type { Span } from '@/components/shared/bento'
import type { HeroProps } from '@/components/shared/hero'
import type { GlyphName } from '@/lib/game/glyphs'

export type MatchGame = HistorySeries['games'][number]

export type MatchPartProps = { s: HistorySeries; game: MatchGame; team: string }

export type GameLook = Pick<HeroProps, 'ground' | 'figure' | 'art' | 'labels' | 'stats'>

export type MatchPart = {
  span: Span
  mark: GlyphName
  lead: string
  sub: string
  ofGame?: boolean
  Body: (p: MatchPartProps) => ReactNode
}

export type MatchParts = Record<'draft' | 'players' | 'timeline', MatchPart>
