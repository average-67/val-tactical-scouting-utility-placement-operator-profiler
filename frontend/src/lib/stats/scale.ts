const STEPS = [1, 2, 5, 10]
const MOST_LINES = 5
const exact = (n: number) => Number(n.toPrecision(6))

export type Scale = { top: number; ticks: number[] }

export function scaleTo(most: number, lines = MOST_LINES): Scale {
  if (most <= 0) return { top: 1, ticks: [0, 1] }
  const power = 10 ** Math.floor(Math.log10(most / lines))
  const step = STEPS.map((s) => exact(s * power)).find((s) => most <= exact(s * lines))!
  const count = Math.ceil(exact(most / step))
  return {
    top: exact(count * step),
    ticks: Array.from({ length: count + 1 }, (_, i) => exact(i * step)),
  }
}

const CLOCK_STEPS = [60, 120, 300, 600, 1200]

export function clockScale(seconds: number[], lines = MOST_LINES) {
  if (seconds.length === 0) return { from: 0, to: 1, ticks: [] }
  const [least, most] = [Math.min(...seconds), Math.max(...seconds)]
  const spans = (step: number) => Math.ceil(most / step) - Math.floor(least / step)
  const step = CLOCK_STEPS.find((s) => spans(s) <= lines) ?? CLOCK_STEPS.at(-1)!
  const from = Math.floor(least / step) * step
  const count = Math.max(1, spans(step))
  return {
    from,
    to: from + count * step,
    ticks: Array.from({ length: count + 1 }, (_, i) => from + i * step),
  }
}
