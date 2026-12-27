export const stillMotion = () =>
  !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
  document.documentElement.dataset.motion === 'reduce'

/** Seconds since `last` for an animation step. The time of a frame can lie before a clock that was read later. */
export const sinceFrame = (t: number, last: number) =>
  Math.max(0, Math.min((t - last) / 1000, 0.05))
