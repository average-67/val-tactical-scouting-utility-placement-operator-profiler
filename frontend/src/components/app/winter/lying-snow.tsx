import { useWinter } from '@/hooks/screen/use-winter'
import { lyingSnow } from '@/lib/app/winter/lying-snow'
import { FINE } from '@/lib/app/winter/winter-art'
import { cn } from '@/lib/utils'
import { SnowBed } from './snow-bed'
import { Sprite } from './sprite'

const PILES = {
  big: lyingSnow(92, 1),
  middle: lyingSnow(58, 5),
  small: lyingSnow(34, 9),
}

type LyingSnowProps = { size: keyof typeof PILES; corner: 'left' | 'right' }

export function LyingSnow({ size, corner }: LyingSnowProps) {
  const { on, live } = useWinter()
  if (!on) return null
  return (
    <span
      aria-hidden
      data-snow
      className={cn(
        'pointer-events-none absolute -top-3 z-1 h-auto! max-w-[70%] overflow-hidden print:hidden',
        size === 'small' && 'max-sm:hidden',
        corner === 'left' ? 'left-1.5' : 'right-1.5 -scale-x-100',
      )}
    >
      <SnowBed
        live={live}
        width={PILES[size][0].length * FINE}
        height={PILES[size].length * FINE}
        className="pointer-events-none! block max-w-none *:pointer-events-auto"
      >
        <Sprite rows={PILES[size]} />
      </SnowBed>
    </span>
  )
}
