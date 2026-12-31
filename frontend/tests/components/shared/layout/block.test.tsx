import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Block } from '@/components/shared/layout/block'

afterEach(cleanup)

const tipOf = (title: string) => {
  const id = screen.getByRole('button', { name: title }).getAttribute('aria-describedby') ?? ''
  return document.getElementById(id)
}

it('keeps the line on how to read a block in its title, before the longer reading', () => {
  render(
    <Block
      mark="ban"
      title="Which maps win rounds?"
      lead="Bar past the line: good."
      sub="Every map."
    >
      <p>picture</p>
    </Block>,
  )
  const tip = tipOf('Which maps win rounds?')
  expect([...tip!.childNodes].map((n) => n.textContent)).toEqual([
    'Bar past the line: good.',
    'Every map.',
  ])
  expect(screen.getAllByText('Bar past the line: good.')).toHaveLength(1)
  expect(screen.getByText('Bar past the line: good.').closest('[hidden]')).toBe(tip)
  expect(screen.getByRole('heading', { name: 'Which maps win rounds?' })).toBeTruthy()
})

it('gives a title a tip for either text alone, and none without', () => {
  render(
    <>
      <Block mark="ban" title="Lead" lead="Tap a player." sub="">
        picture
      </Block>
      <Block mark="ban" title="Sub" lead="" sub="Every map.">
        picture
      </Block>
      <Block mark="ban" title="Plain" lead="" sub="">
        picture
      </Block>
    </>,
  )
  expect([tipOf('Lead')?.textContent, tipOf('Sub')?.textContent]).toEqual([
    'Tap a player.',
    'Every map.',
  ])
  expect(screen.queryByRole('button', { name: 'Plain' })).toBeNull()
})
