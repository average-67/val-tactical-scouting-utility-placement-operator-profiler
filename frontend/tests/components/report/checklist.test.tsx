import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Api } from '@/components/report/editor/dnd'
import { EditorCtx } from '@/components/report/editor/dnd'
import { OwnView } from '@/components/report/editor/own-blocks'
import { type Draft, emptyDraft } from '@/lib/report/report-store'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

let commits = 0

function Harness() {
  const [draft, setDraft] = useState<Draft>(() => ({
    ...emptyDraft(),
    own: {
      c: { kind: 'check', title: 'Checks', text: '', items: ['Ban Olaf', 'Pick Ezreal'], map: '' },
    },
  }))
  const api = {
    editing: true,
    draft,
    update: (fn: (d: Draft) => Draft) => {
      commits += 1
      setDraft(fn)
    },
    say: () => {},
    saved: true,
  } as unknown as Api
  return (
    <EditorCtx value={api}>
      <OwnView id="c" b={draft.own.c} BoardView={() => null} MapDropView={() => null} />
    </EditorCtx>
  )
}

const items = () => screen.getAllByRole('textbox', { name: 'Checklist item' })

const type = (el: HTMLElement, text: string) => {
  el.focus()
  el.textContent = text
  fireEvent.input(el)
  act(() => vi.advanceTimersByTime(1000))
}

test('a checklist item saves on a pause and keeps its row and focus', () => {
  commits = 0
  render(<Harness />)
  const el = items()[0]
  type(el, 'Ban Olaf first')
  expect(commits).toBe(1)
  expect(document.activeElement).toBe(el)
  fireEvent.blur(el)
  expect(commits).toBe(1)
  expect(items()[0]).toBe(el)
  expect(el.textContent).toBe('Ban Olaf first')
  expect(screen.getByRole('checkbox', { name: 'Done: Ban Olaf first' })).toBeTruthy()
})

test('Escape after a pause puts back the text from before the edit', () => {
  commits = 0
  render(<Harness />)
  const el = items()[1]
  type(el, 'Pick Rumble')
  fireEvent.keyDown(el, { key: 'Escape' })
  fireEvent.blur(el)
  expect(el.textContent).toBe('Pick Ezreal')
  expect(screen.getByRole('checkbox', { name: 'Done: Pick Ezreal' })).toBeTruthy()
})
