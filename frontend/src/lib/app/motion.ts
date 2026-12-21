// True when the system asks for less motion or the reader turned motion off in Display.
export const stillMotion = () =>
  !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
  document.documentElement.dataset.motion === 'reduce'
