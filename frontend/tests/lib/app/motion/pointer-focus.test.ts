import { describe, expect, it } from 'vitest'
import { hideFocusAfterPointer } from '@/lib/app/motion/pointer-focus'

describe('hideFocusAfterPointer', () => {
  it('marks pointer use and clears it on navigation keys only', () => {
    const root = document.createElement('div')
    hideFocusAfterPointer(root)
    dispatchEvent(new Event('pointerdown'))
    expect(root.hasAttribute('data-pointer')).toBe(true)
    dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(root.hasAttribute('data-pointer')).toBe(true)
    dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
    expect(root.hasAttribute('data-pointer')).toBe(false)
  })
})
