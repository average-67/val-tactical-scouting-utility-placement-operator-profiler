export const stillMotion = () =>
  !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
  document.documentElement.dataset.motion === 'reduce'

export const sinceFrame = (t: number, last: number) =>
  Math.max(0, Math.min((t - last) / 1000, 0.05))
