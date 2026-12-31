import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { Board } from '@/components/report/editor/board'
import type { Api, Entity } from '@/components/report/editor/dnd'
import { EditorCtx } from '@/components/report/editor/dnd'
import { OwnView } from '@/components/report/editor/own-blocks'
import type { OwnBlock } from '@/lib/report/report-store'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}))

vi.stubGlobal('CSS', { escape: (s: string) => s })

const pool = [{ name: 'One', icon: null, go: { to: '/one' } }] as unknown as Entity[]
const list = { kind: 'list', title: 'Names', text: '', items: ['One', 'Two'], map: '' } as OwnBlock
const row = { id: 'r', label: 'Our picks', kind: 'entity', max: 5, items: ['One', 'Two'] } as const

const show = (editing: boolean) => {
  const api = { editing, pool, update: () => {}, say: () => {} } as unknown as Api
  return render(
    <EditorCtx value={api}>
      <OwnView id="l" b={list} BoardView={() => null} MapDropView={() => null} />
      <Board
        id="b"
        rows={[{ ...row, items: [...row.items] }]}
        setRows={() => {}}
        editing={editing}
      />
    </EditorCtx>,
  )
}

afterEach(cleanup)

it('opens the page of a known name, in a list and on the board', () => {
  show(false)
  const found = screen.getAllByRole('link')
  expect(found.map((a) => a.textContent)).toEqual(['One', 'One'])
  expect(found[0].getAttribute('href')).toBe('/one')
})

it('keeps the names plain while the report is edited', () => {
  show(true)
  expect(screen.queryByRole('link')).toBeNull()
})

it('does not remove a board token on a key pressed on its badge', () => {
  const setRows = vi.fn()
  const api = { editing: true, pool, say: () => {} } as unknown as Api
  render(
    <EditorCtx value={api}>
      <Board
        id="b"
        rows={[{ ...row, items: ['One', 'Two'], badges: { One: '2/3' } }]}
        setRows={setRows}
        editing
      />
    </EditorCtx>,
  )
  fireEvent.keyDown(screen.getByText('2/3'), { key: 'Delete' })
  expect(setRows).not.toHaveBeenCalled()
  fireEvent.keyDown(screen.getByRole('listitem', { name: /One/ }), { key: 'Delete' })
  expect(setRows).toHaveBeenCalledOnce()
})
