import { cells } from '@/lib/app/pixel-font'

const DOT = 0.72

// LED-board wordmark: every cell is a square dot, the letters lit in the brand colour.
export function PixelWord({ word, className }: { word: string; className?: string }) {
  const { lit, off, cols } = cells(word)
  const dots = (list: [number, number][]) =>
    list
      .filter(([x]) => x < cols)
      .map(([x, y]) => `M${x + (1 - DOT) / 2} ${y + (1 - DOT) / 2}h${DOT}v${DOT}h-${DOT}z`)
      .join('')
  return (
    <svg aria-hidden viewBox={`0 0 ${cols} 7`} className={className}>
      <path d={dots(off)} fill="currentColor" opacity={0.05} />
      <path d={dots(lit)} fill="var(--brand)" opacity={0.5} />
    </svg>
  )
}
