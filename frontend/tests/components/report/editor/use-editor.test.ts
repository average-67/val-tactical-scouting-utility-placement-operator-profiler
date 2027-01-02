import type { CollisionDetection, DragEndEvent } from '@dnd-kit/core'
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { useEditor } from '@/components/report/editor/use-editor'
import { toggleHidden } from '@/lib/report/draft-ops'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const input = {
  storeKey: 'report-draft:test',
  sections: ['a', 'b', 'c'].map((id) => ({ id })),
  pool: [],
  poolLabel: 'picks',
} as unknown as Parameters<typeof useEditor>[0]

const section = (id: string) => ({ data: { current: { type: 'section', id, label: id } } })

it('adds, hides, adds again, reorders and reads the draft back from storage', () => {
  const first = renderHook(() => useEditor(input))
  const editor = () => first.result.current
  act(() => editor().add({ kind: 'note' }))
  const note = editor().order.at(-1)!
  expect(editor().order).toEqual(['a', 'b', 'c', note])
  act(() => editor().api.update((d) => toggleHidden(d, 'b')))
  expect(editor().order).toEqual(['a', 'c', note])
  act(() => editor().add({ section: 'b' }, 'a'))
  expect(editor().order).toEqual(['b', 'a', 'c', note])
  act(() =>
    editor().onDragEnd({
      active: section('c'),
      over: section('b'),
      activatorEvent: new KeyboardEvent('keydown'),
      delta: { x: 0, y: 0 },
    } as unknown as DragEndEvent),
  )
  expect(editor().order).toEqual(['c', 'b', 'a', note])
  first.unmount()
  const again = renderHook(() => useEditor(input))
  expect(again.result.current.order).toEqual(['c', 'b', 'a', note])
  expect(again.result.current.api.draft.own[note].title).toBe('Notes')
})

it('puts a picture where the pointer let go, however far the page scrolled', () => {
  const { result } = renderHook(() => useEditor(input))
  act(() => result.current.add({ kind: 'map' }))
  const block = result.current.order.at(-1)!
  const active = {
    data: { current: { type: 'copy', label: 'Sova', name: 'Sova', kind: 'entity' } },
    rect: { current: { translated: null } },
  }
  act(() => {
    result.current.collision({
      active,
      pointerCoordinates: { x: 50, y: 25 },
      droppableContainers: [],
      droppableRects: new Map(),
    } as unknown as Parameters<CollisionDetection>[0])
  })
  act(() =>
    result.current.onDragEnd({
      active,
      over: {
        data: { current: { type: 'mini', block, label: 'map' } },
        rect: { left: 0, top: 0, width: 100, height: 100 },
      },
      activatorEvent: new MouseEvent('mousedown', { clientX: 10, clientY: 10 }),
      delta: { x: 40, y: 75 },
    } as unknown as DragEndEvent),
  )
  expect(result.current.api.draft.own[block].pins).toEqual([{ name: 'Sova', x: 0.5, y: 0.25 }])
})
