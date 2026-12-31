import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MapTip } from '@/components/map/map-tip'

const [first, second] = [vi.fn(), vi.fn()]

beforeEach(() => {
  render(
    <>
      <MapTip fx={0.2} fy={0.2} card={{ title: 'A Main' }} onClose={first} />
      <MapTip fx={0.8} fy={0.8} card={{ title: 'B Main' }} onClose={second} />
    </>,
  )
})
afterEach(() => (cleanup(), vi.clearAllMocks()))

it('closes on Escape once, however many maps show the place', () => {
  fireEvent.keyDown(document.body, { key: 'Escape' })
  expect(first).toHaveBeenCalledOnce()
  expect(second).not.toHaveBeenCalled()
})

it('leaves an Escape alone that a menu has used', () => {
  const menu = (e: Event) => e.preventDefault()
  document.addEventListener('keydown', menu, true)
  fireEvent.keyDown(document.body, { key: 'Escape' })
  document.removeEventListener('keydown', menu, true)
  expect(first).not.toHaveBeenCalled()
})

it('leaves an Escape alone while the filter dialog is open', () => {
  const dialog = document.createElement('dialog')
  dialog.setAttribute('open', '')
  document.body.append(dialog)
  fireEvent.keyDown(document.body, { key: 'Escape' })
  dialog.remove()
  expect(first).not.toHaveBeenCalled()
})
