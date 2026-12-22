import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { type Api, EditorCtx } from '@/components/report/dnd'
import { Palette } from '@/components/report/panel-parts'
import { emptyDraft } from '@/lib/report/report-store'

test('a block of the coach hidden in an old draft waits in the panel', () => {
  const own = { kind: 'note' as const, title: 'Scrim notes', text: 'x', items: [], map: '' }
  const draft = { ...emptyDraft(), own: { 'own-1': own }, hidden: ['own-1'] }
  const onAdd = vi.fn()
  render(
    <EditorCtx value={{ draft } as unknown as Api}>
      <Palette sections={[]} poolLabel="champions" hasMaps={false} onAdd={onAdd} />
    </EditorCtx>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Scrim notes' }))
  expect(onAdd).toHaveBeenCalledWith({ kind: undefined, section: 'own-1' })
})
