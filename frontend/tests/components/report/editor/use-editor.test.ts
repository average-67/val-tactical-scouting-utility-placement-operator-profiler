import type { DragEndEvent } from '@dnd-kit/core'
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
