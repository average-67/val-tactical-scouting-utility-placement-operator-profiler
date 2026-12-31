import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useDraft } from '@/components/report/editor/use-draft'
import { loadDraft } from '@/lib/report/report-store'

it('undoes and redoes with the keys, saves each step and forgets the redo after a new change', () => {
  const { result } = renderHook(() => useDraft('k', true, () => {}))
  const hide = (id: string) => result.current.update((d) => ({ ...d, hidden: [...d.hidden, id] }))
  const key = (shiftKey = false) =>
    act(() => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey, bubbles: true }),
      )
    })
  act(() => {
    hide('a')
    hide('b')
  })
  expect(result.current.draft.hidden).toEqual(['a', 'b'])
  key()
  expect(result.current.draft.hidden).toEqual(['a'])
  expect(loadDraft('k').hidden).toEqual(['a'])
  key(true)
  expect(result.current.draft.hidden).toEqual(['a', 'b'])
  key()
  act(() => hide('c'))
  expect(result.current.canRedo).toBe(false)
  expect(result.current.draft.hidden).toEqual(['a', 'c'])
})
