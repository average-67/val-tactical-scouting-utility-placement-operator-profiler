import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Hint, LinkHint } from './hint'

afterEach(cleanup)

const bubble = () => screen.queryByText('More detail', { selector: '[data-state]' })

describe('Hint', () => {
  it('opens on mouse hover', () => {
    render(<Hint tip="More detail">Title</Hint>)
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Title' }), { pointerType: 'mouse' })
    expect(bubble()).not.toBeNull()
  })

  it('opens on tap', () => {
    render(<Hint tip="More detail">Title</Hint>)
    fireEvent.click(screen.getByRole('button', { name: 'Title' }))
    expect(bubble()).not.toBeNull()
  })

  it('stays open when a hovering mouse clicks the title', () => {
    render(<Hint tip="More detail">Title</Hint>)
    const title = screen.getByRole('button', { name: 'Title' })
    fireEvent.pointerEnter(title, { pointerType: 'mouse' })
    fireEvent.click(title)
    expect(bubble()).not.toBeNull()
  })

  it('ignores touch pointer enter', () => {
    render(<Hint tip="More detail">Title</Hint>)
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Title' }), { pointerType: 'touch' })
    expect(bubble()).toBeNull()
  })

  it('describes the title for assistive tech', () => {
    render(<Hint tip="More detail">Title</Hint>)
    const id = screen.getByRole('button', { name: 'Title' }).getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(id)?.textContent).toBe('More detail')
  })
})

describe('LinkHint', () => {
  it('opens on keyboard focus and keeps the link', () => {
    render(
      <LinkHint tip="More detail">
        <a href="/x">Go</a>
      </LinkHint>,
    )
    fireEvent.focus(screen.getByRole('link', { name: 'Go' }))
    expect(screen.getAllByText('More detail').length).toBeGreaterThan(0)
  })
})
