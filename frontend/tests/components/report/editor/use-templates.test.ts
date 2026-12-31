import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { useTemplates } from '@/components/report/editor/use-templates'
import { emptyDraft } from '@/lib/report/report-store'

afterEach(() => localStorage.clear())

const input = {
  game: 'test',
  draft: emptyDraft(),
  update: () => {},
  say: () => {},
  keep: () => {},
  order: [],
}

it('never gives a new template the name of one that is there', () => {
  const { result } = renderHook(() => useTemplates(input))
  const names = () => result.current.templates.map((t) => t.name)
  act(() => result.current.save())
  act(() => result.current.save())
  act(() => result.current.remove(result.current.templates[0]))
  act(() => result.current.save())
  expect(names()).toEqual(['Template 2', 'Template 1'])
  act(() => result.current.save())
  expect(names()).toEqual(['Template 2', 'Template 1', 'Template 3'])
})
