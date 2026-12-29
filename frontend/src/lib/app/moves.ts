/** What a winter figure does when the coach clicks: small, with its feet in the snow, and never another outfit. */
export type Move = { frames: Keyframe[]; ms: number }

const move = (ms: number, ...frames: string[]): Move => ({
  ms,
  frames: ['none', ...frames, 'none'].map((transform) => ({
    transform,
    transformOrigin: '50% 100%',
  })),
})

/** In passing, for a click anywhere on the page. */
export const SMALL: Move[] = [
  move(500, 'scale(1.04,.95)'),
  move(900, 'rotate(-4deg)', 'rotate(-4deg)'),
  move(900, 'rotate(4deg)', 'rotate(4deg)'),
]

/** For a click on the figure itself, or a snowball. */
export const TRICKS: Move[] = [
  move(600, 'scale(1.1,.9)', 'translateY(-7px)', 'scale(1.05,.95)'),
  move(900, 'rotate(-9deg)', 'rotate(7deg)', 'rotate(-4deg)'),
  move(1000, 'scaleX(-1)', 'scaleX(-1)', 'scaleX(-1)'),
]

let last: Move | undefined
/** Any of them but the one that was last. */
export function anyOf(moves: Move[]): Move {
  const left = moves.filter((m) => m !== last)
  last = left[Math.floor(Math.random() * left.length)]
  return last
}
