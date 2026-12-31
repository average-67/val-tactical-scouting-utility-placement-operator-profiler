import { useWinter } from '@/hooks/screen/use-winter'
import { lyingSnow } from '@/lib/app/winter/lying-snow'
import { cn } from '@/lib/utils'
import { Sprite } from './sprite'

const PILES = {
  big: lyingSnow(92, 1),
  middle: lyingSnow(58, 5),
  small: lyingSnow(34, 9),
}

type LyingSnowProps = { size: keyof typeof PILES; corner: 'left' | 'right' }

export function LyingSnow({ size, corner }: LyingSnowProps) {
  const { on } = useWinter()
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
      <Sprite rows={PILES[size]} className="max-w-none" />
    </span>
  )
}
