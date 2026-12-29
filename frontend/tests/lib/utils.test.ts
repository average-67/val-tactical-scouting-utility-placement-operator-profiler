import { expect, it } from 'vitest'
import { cn } from '@/lib/utils'

it('keeps a design-system text size beside a text colour, and the last size wins', () => {
  expect(cn('text-label', 'text-faint')).toBe('text-label text-faint')
  expect(cn('text-mark', 'text-foreground')).toBe('text-mark text-foreground')
  expect(cn('text-caption text-brand', 'text-kpi')).toBe('text-brand text-kpi')
  expect(cn('text-section', 'text-sm')).toBe('text-sm')
})
