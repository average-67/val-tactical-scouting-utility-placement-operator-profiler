const STEPS = [5, 10, 20, 25]
const MOST_STEPS = 4

export function axisOf(highest: number) {
  const step = STEPS.find((s) => highest / s <= MOST_STEPS) ?? STEPS.at(-1)!
  const steps = Math.max(1, Math.ceil(highest / step))
  return Array.from({ length: steps + 1 }, (_, i) => i * step)
}
