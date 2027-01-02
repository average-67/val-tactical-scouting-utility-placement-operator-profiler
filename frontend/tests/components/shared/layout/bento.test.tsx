import { render, screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Bento, Tile } from '@/components/shared/layout/bento'

const page = (answer?: string) => (
  <Bento page="test">
    <Tile id="late">{answer && <p>{answer}</p>}</Tile>
    <Tile id="there">
      <p>There</p>
    </Tile>
  </Bento>
)
const tile = (id: string) => document.querySelector<HTMLElement>(`[data-tile=${id}]`)!

it('a tile hides while it is empty and shows once its answer comes', async () => {
  const { rerender } = render(page())
  expect(tile('late').hidden).toBe(true)
  expect(tile('there').hidden).toBe(false)
  rerender(page('Answer'))
  await waitFor(() => expect(tile('late').hidden).toBe(false))
  expect(screen.getByText('Answer')).toBeTruthy()
  rerender(page())
  await waitFor(() => expect(tile('late').hidden).toBe(true))
})
