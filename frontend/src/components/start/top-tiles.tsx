import type { ComponentProps, ReactNode } from 'react'
import { PictureTile } from '@/components/shared/cards/hero'
import { Tile } from '@/components/shared/layout/bento'

type TopTilesProps = {
  answer: ReactNode
  waits?: ComponentProps<typeof PictureTile>[]
  next?: ReactNode
  last?: ReactNode
}

export function topTiles({ answer, waits = [], next, last }: TopTilesProps) {
  const [first, second] = waits.map((w, i) => (
    <Tile key={`waits-${i + 1}`} id={`waits-${i + 1}`} span={3} tall={waits.length === 1}>
      <PictureTile {...w} />
    </Tile>
  ))
  return [
    <Tile key="answer" id="answer" span={next || first ? 6 : 9} tall narrow="row">
      {answer}
    </Tile>,
    next && (
      <Tile key="opponent" id="opponent" span={3} tall>
        {next}
      </Tile>
    ),
    first,
    last && (
      <Tile key="matches" id="matches" span={3} tall>
        {last}
      </Tile>
    ),
    second,
  ]
}
