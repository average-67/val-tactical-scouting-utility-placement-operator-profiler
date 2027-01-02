export const SQUARES = 5

export const filledOf = (percent: number, square: number) =>
  Math.min(1, Math.max(0, (percent * SQUARES) / 100 - square))

const MIDDLE = 2

export function againstAverage(own: number, average: number) {
  const scale = Math.max(own, Math.min(100, MIDDLE * average)) || 1
  return { part: own / scale, line: average / scale }
}

export function placeOf(own: number, average: number) {
  const gap = Math.round(own) - Math.round(average)
  if (gap === 0) return 'Average'
  return gap > 0 ? 'Above average' : 'Below average'
}
