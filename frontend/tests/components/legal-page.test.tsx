import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Contacts } from '@/components/legal/legal-page'
import { CONTACTS } from '@/lib/text/notices'

it('gives a private way to write to each person who runs the site', () => {
  render(<Contacts />)
  for (const c of CONTACTS)
    expect(screen.getByRole('link', { name: c.email }).getAttribute('href')).toBe(
      `mailto:${c.email}`,
    )
})
