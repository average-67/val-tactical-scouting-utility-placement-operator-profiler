import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('uses the shadow ink token for head art shadows', () => {
  const source = readFileSync('src/components/page-head/head-art.tsx', 'utf8')
  expect(source).toContain('rgb(var(--shadow-ink) / 0.75)')
  expect(source).toContain('rgb(var(--shadow-ink) / 0.8)')
  expect(source).not.toContain('rgb(0 0 0 /')
})
