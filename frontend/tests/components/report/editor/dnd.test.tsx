import { DndContext, useDraggable } from '@dnd-kit/core'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { keyboardSlots, useDragSensors } from '@/components/report/editor/dnd'

function Handle() {
  const d = useDraggable({ id: 'a' })
  return (
    <button type="button" ref={d.setNodeRef} {...d.attributes} {...d.listeners}>
      Text
    </button>
  )
}

type BoardProps = { onDragStart: () => void }

function Board({ onDragStart }: BoardProps) {
  return (
    <DndContext sensors={useDragSensors(keyboardSlots)} onDragStart={onDragStart}>
      <Handle />
    </DndContext>
  )
}

it('leaves Enter to the click of the button and picks up with Space', () => {
  const started = vi.fn()
  render(<Board onDragStart={started} />)
  const button = screen.getByRole('button', { name: 'Text' })
  expect(fireEvent.keyDown(button, { code: 'Enter', key: 'Enter' })).toBe(true)
  expect(started).not.toHaveBeenCalled()
  fireEvent.keyDown(button, { code: 'Space', key: ' ' })
  expect(started).toHaveBeenCalledOnce()
})
