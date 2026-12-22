export const stillMotion = () =>
  !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
  document.documentElement.dataset.motion === 'reduce'
