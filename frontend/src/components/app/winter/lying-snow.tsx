import { useWinter } from '@/hooks/screen/use-winter'
import { cn } from '@/lib/utils'
import { Pile } from './pile'

const DRIFTS = {
  big: {
    shape: { peak: 12, reach: 42, deep: 5, seed: 1 },
    rows: 14,
    edge: 8,
    look: '-top-6 w-1/2 max-w-[450px]',
  },
  middle: {
    shape: { peak: 14, reach: 26, deep: 4, seed: 4 },
    rows: 11,
    edge: 6,
    look: '-top-[18px] w-1/2 max-w-[300px]',
  },
  small: {
    shape: { peak: 9, reach: 22, deep: 3.4, seed: 2 },
    rows: 9,
    edge: 4,
    look: '-top-3 w-2/3 max-w-[220px]',
  },
}

type LyingSnowProps = {
  place: string
  size: keyof typeof DRIFTS
  corner: 'left' | 'right'
  boxed?: boolean
}

export function LyingSnow({ place, size, corner, boxed }: LyingSnowProps) {
  const { on, live } = useWinter()
  if (!on) return null
  const { look, ...drift } = DRIFTS[size]
  return (
    <Pile
      {...drift}
      place={place}
      corner={corner}
      live={live}
      boxed={boxed}
      className={cn('absolute z-1 print:hidden', look, corner === 'left' ? 'left-0' : 'right-0')}
    />
  )
}
