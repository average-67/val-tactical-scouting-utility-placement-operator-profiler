export const SQUARES = 10

export const filledOf = (percent: number, square: number) =>
  Math.min(1, Math.max(0, (percent * SQUARES) / 100 - square))
