export type Move = { frames: Keyframe[]; ms: number }

const move = (ms: number, ...frames: string[]): Move => ({
  ms,
  frames: ['none', ...frames, 'none'].map((transform) => ({
    transform,
    transformOrigin: '50% 100%',
  })),
})

export const SMALL: Move[] = [
  move(500, 'scale(1.04,.95)'),
  move(900, 'rotate(-4deg)', 'rotate(-4deg)'),
  move(900, 'rotate(4deg)', 'rotate(4deg)'),
]

export const TRICKS: Move[] = [
  move(600, 'scale(1.1,.9)', 'translateY(-7px)', 'scale(1.05,.95)'),
  move(900, 'rotate(-9deg)', 'rotate(7deg)', 'rotate(-4deg)'),
  move(1000, 'scaleX(-1)', 'scaleX(-1)', 'scaleX(-1)'),
]

let last: Move | undefined
export function anyOf(moves: Move[]): Move {
  const left = moves.filter((m) => m !== last)
  last = left[Math.floor(Math.random() * left.length)]
  return last
}
