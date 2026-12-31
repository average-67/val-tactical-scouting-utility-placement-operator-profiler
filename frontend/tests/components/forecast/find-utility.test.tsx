import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { FindUtility } from '@/components/forecast/find-utility'

type LinkProps = { to: string; children: ReactNode }
type MapProps = { layer: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: LinkProps) => <a href={to}>{children}</a>,
}))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({
    ability: (ability: string, map: string) => ({ to: `/utility/${map}/${ability}` }),
  }),
}))
vi.mock('@/hooks/data/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))
vi.mock('@/components/map/map-view', () => ({ MapView: ({ layer }: MapProps) => layer }))
vi.mock('@/lib/forecast/hunts', () => ({
  WITHIN_M: 8,
  spotNear: () => undefined,
  hunts: () => [
    {
      id: 'h',
      agent: 'cypher',
      ability: 'trapwire',
      trap: true,
      spots: [
        {
          cell: 1,
          side: 'defender',
          rounds: { count: 9, total: 20 },
          ability: 'trapwire',
          agent: 'cypher',
        },
      ],
    },
  ],
}))

it('links the ability only after the call', () => {
  render(<FindUtility found={{ spots: [], grid: 10 } as never} map="haven" team="A" />)
  expect(screen.queryByRole('link')).toBeNull()
  fireEvent.keyDown(screen.getByRole('button', { name: /Mark a place/ }), { key: 'ArrowRight' })
  fireEvent.click(screen.getByRole('button', { name: 'Look here' }))
  expect(screen.getByRole('link', { name: 'trapwire' }).getAttribute('href')).toBe(
    '/utility/haven/trapwire',
  )
})
