const KEYBOARD_KEYS = new Set([
  'Tab',
  'Escape',
  'Enter',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
])

export function hideFocusAfterPointer(root: HTMLElement = document.documentElement) {
  addEventListener('pointerdown', () => root.toggleAttribute('data-pointer', true), true)
  addEventListener(
    'keydown',
    (e) => {
      if (KEYBOARD_KEYS.has(e.key)) root.removeAttribute('data-pointer')
    },
    true,
  )
}
