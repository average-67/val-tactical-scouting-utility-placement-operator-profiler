import type { HistorySeries } from '@/api/generated'
import { splash } from '@/lib/game/head-art'

type SeriesArtProps = { s: HistorySeries; className?: string }

export const SeriesArt = ({ s, className }: SeriesArtProps) =>
  s.games[0] ? (
    <img src={splash(s.games[0].map)} alt="" loading="lazy" className={className} />
  ) : null
