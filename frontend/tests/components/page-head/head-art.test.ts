import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('fades the head art into the card of the theme', () => {
  const source = readFileSync('src/components/page-head/head-art.tsx', 'utf8')
  expect(source).toContain('var(--card)')
  expect(source).not.toContain('rgb(0 0 0 /')
})
